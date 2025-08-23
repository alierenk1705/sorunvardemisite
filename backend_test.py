import requests
import sys
import json
from datetime import datetime

class TurkishProblemPlatformTester:
    def __init__(self, base_url="https://problemshare.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.created_problem_id = None
        self.user_identifier = f"test_user_{datetime.now().strftime('%H%M%S')}"

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if endpoint else f"{self.api_url}/"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, list):
                        print(f"   Response: List with {len(response_data)} items")
                    else:
                        print(f"   Response keys: {list(response_data.keys()) if isinstance(response_data, dict) else 'Not a dict'}")
                except:
                    print(f"   Response: {response.text[:100]}...")
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}...")

            return success, response.json() if response.status_code < 400 else {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test API health check"""
        success, response = self.run_test(
            "API Health Check",
            "GET",
            "",
            200
        )
        return success

    def test_create_problem_anonymous(self):
        """Test creating an anonymous problem"""
        problem_data = {
            "title": "Test Sorunu - Anonim",
            "description": "Bu bir test sorunu açıklamasıdır. Anonim olarak paylaşılmıştır.",
            "is_anonymous": True
        }
        
        success, response = self.run_test(
            "Create Anonymous Problem",
            "POST",
            "problems",
            200,
            data=problem_data
        )
        
        if success and 'id' in response:
            self.created_problem_id = response['id']
            print(f"   Created problem ID: {self.created_problem_id}")
            return True
        return False

    def test_create_problem_named(self):
        """Test creating a named problem"""
        problem_data = {
            "title": "Test Sorunu - İsimli",
            "description": "Bu bir test sorunu açıklamasıdır. İsimli olarak paylaşılmıştır.",
            "author_name": "Test Kullanıcısı",
            "is_anonymous": False
        }
        
        success, response = self.run_test(
            "Create Named Problem",
            "POST",
            "problems",
            200,
            data=problem_data
        )
        return success

    def test_get_problems(self):
        """Test getting all problems"""
        success, response = self.run_test(
            "Get All Problems",
            "GET",
            "problems",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} problems")
            if len(response) > 0:
                problem = response[0]
                required_fields = ['id', 'title', 'description', 'is_anonymous', 'created_at', 'support_count', 'solution_count']
                missing_fields = [field for field in required_fields if field not in problem]
                if missing_fields:
                    print(f"   ⚠️  Missing fields in problem: {missing_fields}")
                else:
                    print(f"   ✅ All required fields present in problem")
        
        return success

    def test_get_problem_by_id(self):
        """Test getting a specific problem by ID"""
        if not self.created_problem_id:
            print("❌ No problem ID available for testing")
            return False
            
        success, response = self.run_test(
            "Get Problem by ID",
            "GET",
            f"problems/{self.created_problem_id}",
            200
        )
        return success

    def test_create_comment_anonymous(self):
        """Test creating an anonymous comment"""
        if not self.created_problem_id:
            print("❌ No problem ID available for testing")
            return False
            
        comment_data = {
            "problem_id": self.created_problem_id,
            "content": "Bu bir test yorumudur. Anonim olarak yazılmıştır.",
            "is_anonymous": True
        }
        
        success, response = self.run_test(
            "Create Anonymous Comment",
            "POST",
            "comments",
            200,
            data=comment_data
        )
        return success

    def test_create_comment_named(self):
        """Test creating a named comment"""
        if not self.created_problem_id:
            print("❌ No problem ID available for testing")
            return False
            
        comment_data = {
            "problem_id": self.created_problem_id,
            "content": "Bu bir test yorumudur. İsimli olarak yazılmıştır.",
            "author_name": "Test Yorumcusu",
            "is_anonymous": False
        }
        
        success, response = self.run_test(
            "Create Named Comment",
            "POST",
            "comments",
            200,
            data=comment_data
        )
        return success

    def test_get_problem_comments(self):
        """Test getting comments for a problem"""
        if not self.created_problem_id:
            print("❌ No problem ID available for testing")
            return False
            
        success, response = self.run_test(
            "Get Problem Comments",
            "GET",
            f"problems/{self.created_problem_id}/comments",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} comments")
        
        return success

    def test_create_support_reaction(self):
        """Test creating a support reaction"""
        if not self.created_problem_id:
            print("❌ No problem ID available for testing")
            return False
            
        reaction_data = {
            "problem_id": self.created_problem_id,
            "reaction_type": "support",
            "user_identifier": self.user_identifier
        }
        
        success, response = self.run_test(
            "Create Support Reaction",
            "POST",
            "reactions",
            200,
            data=reaction_data
        )
        return success

    def test_create_solution_reaction(self):
        """Test creating a solution reaction"""
        if not self.created_problem_id:
            print("❌ No problem ID available for testing")
            return False
            
        reaction_data = {
            "problem_id": self.created_problem_id,
            "reaction_type": "solution",
            "user_identifier": f"{self.user_identifier}_2"  # Different user for solution
        }
        
        success, response = self.run_test(
            "Create Solution Reaction",
            "POST",
            "reactions",
            200,
            data=reaction_data
        )
        return success

    def test_duplicate_reaction(self):
        """Test that duplicate reactions are prevented"""
        if not self.created_problem_id:
            print("❌ No problem ID available for testing")
            return False
            
        reaction_data = {
            "problem_id": self.created_problem_id,
            "reaction_type": "support",
            "user_identifier": self.user_identifier  # Same user as before
        }
        
        success, response = self.run_test(
            "Duplicate Reaction (Should Fail)",
            "POST",
            "reactions",
            400,  # Should return 400 for duplicate
            data=reaction_data
        )
        return success

    def test_get_popular_problems(self):
        """Test getting popular problems"""
        success, response = self.run_test(
            "Get Popular Problems",
            "GET",
            "problems/popular",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} popular problems")
        
        return success

    def test_validation_errors(self):
        """Test validation errors"""
        print(f"\n🔍 Testing Validation Errors...")
        
        # Test empty title
        empty_title_data = {
            "title": "",
            "description": "Valid description",
            "is_anonymous": True
        }
        
        try:
            response = requests.post(f"{self.api_url}/problems", json=empty_title_data)
            if response.status_code == 422:  # FastAPI validation error
                print("✅ Empty title validation working")
                self.tests_passed += 1
            else:
                print(f"❌ Expected 422 for empty title, got {response.status_code}")
        except Exception as e:
            print(f"❌ Error testing empty title: {e}")
        
        self.tests_run += 1
        return True

def main():
    print("🚀 Starting Turkish Problem Platform API Tests")
    print("=" * 60)
    
    tester = TurkishProblemPlatformTester()
    
    # Run all tests in sequence
    test_methods = [
        tester.test_health_check,
        tester.test_create_problem_anonymous,
        tester.test_create_problem_named,
        tester.test_get_problems,
        tester.test_get_problem_by_id,
        tester.test_create_comment_anonymous,
        tester.test_create_comment_named,
        tester.test_get_problem_comments,
        tester.test_create_support_reaction,
        tester.test_create_solution_reaction,
        tester.test_duplicate_reaction,
        tester.test_get_popular_problems,
        tester.test_validation_errors
    ]
    
    for test_method in test_methods:
        try:
            test_method()
        except Exception as e:
            print(f"❌ Test {test_method.__name__} failed with exception: {e}")
    
    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 FINAL RESULTS")
    print(f"Tests Run: {tester.tests_run}")
    print(f"Tests Passed: {tester.tests_passed}")
    print(f"Success Rate: {(tester.tests_passed/tester.tests_run)*100:.1f}%")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())