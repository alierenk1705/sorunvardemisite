from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Enums
class ReactionType(str, Enum):
    SUPPORT = "support"
    SOLUTION = "solution"

class ProblemCategory(str, Enum):
    WORK = "is_hayati"
    FAMILY = "aile"
    HEALTH = "saglik"
    EDUCATION = "egitim"
    RELATIONSHIPS = "iliskiler"
    FINANCIAL = "mali_durumlar"
    TECHNOLOGY = "teknoloji"
    SOCIAL = "sosyal_hayat"
    OTHER = "diger"

# Models
class Problem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    category: ProblemCategory = ProblemCategory.OTHER
    author_name: Optional[str] = None
    is_anonymous: bool = True
    user_identifier: str = Field(default_factory=lambda: str(uuid.uuid4()))  # For tracking ownership
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    support_count: int = 0
    solution_count: int = 0

class ProblemCreate(BaseModel):
    title: str = Field(..., min_length=1, description="Problem title is required")
    description: str = Field(..., min_length=1, description="Problem description is required")
    category: ProblemCategory = ProblemCategory.OTHER
    author_name: Optional[str] = None
    is_anonymous: bool = True
    user_identifier: str

class Comment(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    problem_id: str
    content: str
    author_name: Optional[str] = None
    is_anonymous: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CommentCreate(BaseModel):
    problem_id: str
    content: str = Field(..., min_length=1, description="Comment content is required")
    author_name: Optional[str] = None
    is_anonymous: bool = True

class Reaction(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    problem_id: str
    reaction_type: ReactionType
    user_identifier: str  # IP or session ID for anonymous users
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ReactionCreate(BaseModel):
    problem_id: str
    reaction_type: ReactionType
    user_identifier: str

# Helper function to prepare data for MongoDB
def prepare_for_mongo(data):
    if isinstance(data.get('created_at'), datetime):
        data['created_at'] = data['created_at'].isoformat()
    return data

def parse_from_mongo(item):
    if isinstance(item.get('created_at'), str):
        item['created_at'] = datetime.fromisoformat(item['created_at'].replace('Z', '+00:00'))
    return item

# Problem endpoints
@api_router.post("/problems", response_model=Problem)
async def create_problem(problem_data: ProblemCreate):
    problem = Problem(**problem_data.dict())
    problem_dict = prepare_for_mongo(problem.dict())
    await db.problems.insert_one(problem_dict)
    return problem

@api_router.get("/problems", response_model=List[Problem])
async def get_problems(category: Optional[str] = None):
    # Build query filter
    filter_query = {}
    if category and category != "all":
        filter_query["category"] = category
    
    problems = await db.problems.find(filter_query).sort("created_at", -1).to_list(100)
    result_problems = []
    
    for problem in problems:
        problem = parse_from_mongo(problem)
        # Count reactions for each problem
        support_count = await db.reactions.count_documents({
            "problem_id": problem["id"], 
            "reaction_type": "support"
        })
        solution_count = await db.reactions.count_documents({
            "problem_id": problem["id"], 
            "reaction_type": "solution"
        })
        problem["support_count"] = support_count
        problem["solution_count"] = solution_count
        result_problems.append(Problem(**problem))
    
    return result_problems

@api_router.get("/problems/popular", response_model=List[Problem])
async def get_popular_problems():
    # Get problems with most reactions (support + solution)
    pipeline = [
        {
            "$lookup": {
                "from": "reactions",
                "localField": "id",
                "foreignField": "problem_id",
                "as": "reactions"
            }
        },
        {
            "$addFields": {
                "total_reactions": {"$size": "$reactions"},
                "support_count": {
                    "$size": {
                        "$filter": {
                            "input": "$reactions",
                            "cond": {"$eq": ["$$this.reaction_type", "support"]}
                        }
                    }
                },
                "solution_count": {
                    "$size": {
                        "$filter": {
                            "input": "$reactions",
                            "cond": {"$eq": ["$$this.reaction_type", "solution"]}
                        }
                    }
                }
            }
        },
        {"$match": {"total_reactions": {"$gte": 1}}},
        {"$sort": {"total_reactions": -1}},
        {"$limit": 20}
    ]
    
    popular_problems = await db.problems.aggregate(pipeline).to_list(20)
    result = []
    for problem in popular_problems:
        problem = parse_from_mongo(problem)
        # Remove the reactions array as we don't need it in response
        problem.pop("reactions", None)
        problem.pop("total_reactions", None)
        result.append(Problem(**problem))
    
    return result

@api_router.get("/problems/{problem_id}", response_model=Problem)
async def get_problem(problem_id: str):
    problem = await db.problems.find_one({"id": problem_id})
    if not problem:
        raise HTTPException(status_code=404, detail="Problem not found")
    
    problem = parse_from_mongo(problem)
    # Count reactions
    support_count = await db.reactions.count_documents({
        "problem_id": problem_id, 
        "reaction_type": "support"
    })
    solution_count = await db.reactions.count_documents({
        "problem_id": problem_id, 
        "reaction_type": "solution"
    })
    problem["support_count"] = support_count
    problem["solution_count"] = solution_count
    
    return Problem(**problem)

# Comment endpoints
@api_router.post("/comments", response_model=Comment)
async def create_comment(comment_data: CommentCreate):
    # Check if problem exists
    problem = await db.problems.find_one({"id": comment_data.problem_id})
    if not problem:
        raise HTTPException(status_code=404, detail="Problem not found")
    
    comment = Comment(**comment_data.dict())
    comment_dict = prepare_for_mongo(comment.dict())
    await db.comments.insert_one(comment_dict)
    return comment

@api_router.get("/problems/{problem_id}/comments", response_model=List[Comment])
async def get_problem_comments(problem_id: str):
    comments = await db.comments.find({"problem_id": problem_id}).sort("created_at", 1).to_list(100)
    return [Comment(**parse_from_mongo(comment)) for comment in comments]

# Reaction endpoints
@api_router.post("/reactions", response_model=Reaction)
async def create_reaction(reaction_data: ReactionCreate):
    # Check if problem exists
    problem = await db.problems.find_one({"id": reaction_data.problem_id})
    if not problem:
        raise HTTPException(status_code=404, detail="Problem not found")
    
    # Check if user already reacted to this problem with same type
    existing_reaction = await db.reactions.find_one({
        "problem_id": reaction_data.problem_id,
        "reaction_type": reaction_data.reaction_type,
        "user_identifier": reaction_data.user_identifier
    })
    
    if existing_reaction:
        raise HTTPException(status_code=400, detail="Already reacted")
    
    reaction = Reaction(**reaction_data.dict())
    reaction_dict = prepare_for_mongo(reaction.dict())
    await db.reactions.insert_one(reaction_dict)
    return reaction

# Get categories endpoint
@api_router.get("/categories")
async def get_categories():
    categories = [
        {"value": "all", "label": "Tüm Kategoriler"},
        {"value": "is_hayati", "label": "İş Hayatı"},
        {"value": "aile", "label": "Aile"},
        {"value": "saglik", "label": "Sağlık"},
        {"value": "egitim", "label": "Eğitim"},
        {"value": "iliskiler", "label": "İlişkiler"},
        {"value": "mali_durumlar", "label": "Mali Durumlar"},
        {"value": "teknoloji", "label": "Teknoloji"},
        {"value": "sosyal_hayat", "label": "Sosyal Hayat"},
        {"value": "diger", "label": "Diğer"}
    ]
    return categories

# Delete problem endpoint
@api_router.delete("/problems/{problem_id}")
async def delete_problem(problem_id: str, user_identifier: str):
    # Find the problem
    problem = await db.problems.find_one({"id": problem_id})
    if not problem:
        raise HTTPException(status_code=404, detail="Problem not found")
    
    # Check if user owns this problem
    if problem.get("user_identifier") != user_identifier:
        raise HTTPException(status_code=403, detail="Not authorized to delete this problem")
    
    # Delete related comments and reactions
    await db.comments.delete_many({"problem_id": problem_id})
    await db.reactions.delete_many({"problem_id": problem_id})
    
    # Delete the problem
    result = await db.problems.delete_one({"id": problem_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Problem not found")
    
    return {"message": "Problem successfully deleted"}

# Health check endpoint
@api_router.get("/")
async def root():
    return {"message": "Problem Sharing Platform API"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()