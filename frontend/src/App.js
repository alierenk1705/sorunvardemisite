import React, { useState, useEffect } from "react";
import "./App.css";
import axios from "axios";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./components/ui/card";
import { Input } from "./components/ui/input";
import { Textarea } from "./components/ui/textarea";
import { Label } from "./components/ui/label";
import { Switch } from "./components/ui/switch";
import { Badge } from "./components/ui/badge";
import { Separator } from "./components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select";
import { toast } from "sonner";
import { Toaster } from "./components/ui/sonner";
import { MessageSquare, Heart, Lightbulb, Plus, Eye, Moon, Sun, Users, TrendingUp, Filter, Tag, Trash2 } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [problems, setProblems] = useState([]);
  const [popularProblems, setPopularProblems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedProblem, setSelectedProblem] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState("recent");

  // Form states
  const [problemForm, setProblemForm] = useState({
    title: "",
    description: "",
    category: "diger",
    author_name: "",
    is_anonymous: true
  });

  const [commentForm, setCommentForm] = useState({
    content: "",
    author_name: "",
    is_anonymous: true
  });

  // Generate user identifier for reactions (simple session-based)
  const [userIdentifier] = useState(() => 
    localStorage.getItem('user_id') || (() => {
      const id = 'user_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('user_id', id);
      return id;
    })()
  );

  useEffect(() => {
    fetchCategories();
    fetchProblems();
    fetchPopularProblems();
  }, []);

  useEffect(() => {
    fetchProblems();
  }, [selectedCategory]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const fetchCategories = async () => {
    try {
      const response = await axios.get(`${API}/categories`);
      setCategories(response.data);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const fetchProblems = async () => {
    try {
      const response = await axios.get(`${API}/problems`, {
        params: selectedCategory !== "all" ? { category: selectedCategory } : {}
      });
      setProblems(response.data);
    } catch (error) {
      console.error('Error fetching problems:', error);
      toast.error('Sorunlar yüklenirken hata oluştu');
    }
  };

  const fetchPopularProblems = async () => {
    try {
      const response = await axios.get(`${API}/problems/popular`);
      setPopularProblems(response.data);
    } catch (error) {
      console.error('Error fetching popular problems:', error);
    }
  };

  const fetchComments = async (problemId) => {
    try {
      const response = await axios.get(`${API}/problems/${problemId}/comments`);
      setComments(response.data);
    } catch (error) {
      console.error('Error fetching comments:', error);
      toast.error('Yorumlar yüklenirken hata oluştu');
    }
  };

  const handleSubmitProblem = async (e) => {
    e.preventDefault();
    if (!problemForm.title.trim() || !problemForm.description.trim()) {
      toast.error('Başlık ve açıklama zorunludur');
      return;
    }

    setLoading(true);
    try {
      await axios.post(`${API}/problems`, {
        title: problemForm.title,
        description: problemForm.description,
        category: problemForm.category,
        author_name: problemForm.is_anonymous ? null : problemForm.author_name,
        is_anonymous: problemForm.is_anonymous,
        user_identifier: userIdentifier
      });
      
      toast.success('Sorununuz başarıyla paylaşıldı!');
      setProblemForm({ title: "", description: "", category: "diger", author_name: "", is_anonymous: true });
      fetchProblems();
      fetchPopularProblems();
    } catch (error) {
      console.error('Error creating problem:', error);
      toast.error('Sorun paylaşılırken hata oluştu');
    }
    setLoading(false);
  };

  const handleSubmitComment = async (e) => {
    e.preventDefault();
    if (!commentForm.content.trim()) {
      toast.error('Yorum içeriği boş olamaz');
      return;
    }

    try {
      await axios.post(`${API}/comments`, {
        problem_id: selectedProblem.id,
        content: commentForm.content,
        author_name: commentForm.is_anonymous ? null : commentForm.author_name,
        is_anonymous: commentForm.is_anonymous
      });
      
      toast.success('Yorumunuz eklendi!');
      setCommentForm({ content: "", author_name: "", is_anonymous: true });
      fetchComments(selectedProblem.id);
    } catch (error) {
      console.error('Error creating comment:', error);
      toast.error('Yorum eklenirken hata oluştu');
    }
  };

  const handleReaction = async (problemId, reactionType) => {
    try {
      await axios.post(`${API}/reactions`, {
        problem_id: problemId,
        reaction_type: reactionType,
        user_identifier: userIdentifier
      });
      
      toast.success(reactionType === 'support' ? 'Destek verdiniz!' : 'Çözüm önerdiniz!');
      fetchProblems();
      fetchPopularProblems();
    } catch (error) {
      if (error.response?.status === 400) {
        toast.error('Bu soruna zaten tepki verdiniz');
      } else {
        console.error('Error creating reaction:', error);
        toast.error('Tepki verirken hata oluştu');
      }
    }
  };

  const openProblemDetail = async (problem) => {
    setSelectedProblem(problem);
    await fetchComments(problem.id);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('tr-TR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleDeleteProblem = async (problemId) => {
    try {
      await axios.delete(`${API}/problems/${problemId}?user_identifier=${userIdentifier}`);
      toast.success('Sorun başarıyla silindi!');
      fetchProblems();
      fetchPopularProblems();
    } catch (error) {
      if (error.response?.status === 403) {
        toast.error('Bu sorunu silme yetkiniz yok');
      } else if (error.response?.status === 404) {
        toast.error('Sorun bulunamadı');
      } else {
        console.error('Error deleting problem:', error);
        toast.error('Sorun silinirken hata oluştu');
      }
    }
  };

  const getCategoryLabel = (categoryValue) => {
    const category = categories.find(cat => cat.value === categoryValue);
    return category ? category.label : categoryValue;
  };

  const getCategoryColor = (categoryValue) => {
    const colors = {
      'is_hayati': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      'aile': 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      'saglik': 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
      'egitim': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
      'iliskiler': 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
      'mali_durumlar': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      'teknoloji': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
      'sosyal_hayat': 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
      'diger': 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
    };
    return colors[categoryValue] || colors['diger'];
  };

  const displayProblems = activeTab === "recent" ? problems : popularProblems;

  return (
    <div className={`min-h-screen transition-colors duration-300 ${darkMode ? 'dark bg-gray-900' : 'bg-gray-50'}`}>
      <Toaster position="top-right" />
      
      {/* Header */}
      <header className="border-b bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-gradient-to-r from-orange-500 to-red-500 rounded-full flex items-center justify-center">
                <Lightbulb className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-4xl font-bold text-gray-900 dark:text-white">Sorun Var Demi</h1>
                <p className="text-lg text-gray-600 dark:text-gray-400 mt-1">Sorununu dile getir, yalnız olmadığını keşfet.</p>
              </div>
            </div>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDarkMode(!darkMode)}
              className="rounded-full"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Main Actions */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Share Problem Card */}
          <Dialog>
            <DialogTrigger asChild>
              <Card className="cursor-pointer hover:shadow-lg transition-all duration-300 border-2 border-dashed border-orange-300 hover:border-orange-400 bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm">
                <CardHeader className="text-center pb-2">
                  <div className="w-16 h-16 bg-gradient-to-r from-orange-500 to-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Plus className="w-8 h-8 text-white" />
                  </div>
                  <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">Sorununu Paylaş</CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-400">
                    Yaşadığın sorunu toplulukla paylaş, destek al
                  </CardDescription>
                </CardHeader>
              </Card>
            </DialogTrigger>
            
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Yeni Sorun Paylaş</DialogTitle>
                <DialogDescription>
                  Sorununuzu detaylı bir şekilde açıklayın. İsterseniz anonim olarak paylaşabilirsiniz.
                </DialogDescription>
              </DialogHeader>
              
              <form onSubmit={handleSubmitProblem} className="space-y-6">
                <div>
                  <Label htmlFor="title">Başlık *</Label>
                  <Input
                    id="title"
                    value={problemForm.title}
                    onChange={(e) => setProblemForm({...problemForm, title: e.target.value})}
                    placeholder="Sorununuzun başlığını yazın..."
                    className="mt-2"
                  />
                </div>
                
                <div>
                  <Label htmlFor="description">Açıklama *</Label>
                  <Textarea
                    id="description"
                    value={problemForm.description}
                    onChange={(e) => setProblemForm({...problemForm, description: e.target.value})}
                    placeholder="Sorununuzu detaylı bir şekilde açıklayın..."
                    rows={4}
                    className="mt-2"
                  />
                </div>
                
                <div>
                  <Label htmlFor="category">Kategori</Label>
                  <Select value={problemForm.category} onValueChange={(value) => setProblemForm({...problemForm, category: value})}>
                    <SelectTrigger className="mt-2">
                      <SelectValue placeholder="Kategori seçin" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.filter(cat => cat.value !== "all").map((category) => (
                        <SelectItem key={category.value} value={category.value}>
                          {category.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Switch
                    id="anonymous"
                    checked={problemForm.is_anonymous}
                    onCheckedChange={(checked) => setProblemForm({...problemForm, is_anonymous: checked})}
                  />
                  <Label htmlFor="anonymous">Anonim olarak paylaş</Label>
                </div>
                
                {!problemForm.is_anonymous && (
                  <div>
                    <Label htmlFor="author_name">Adınız</Label>
                    <Input
                      id="author_name"
                      value={problemForm.author_name}
                      onChange={(e) => setProblemForm({...problemForm, author_name: e.target.value})}
                      placeholder="Adınızı yazın..."
                      className="mt-2"
                    />
                  </div>
                )}
                
                <Button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600">
                  {loading ? 'Paylaşılıyor...' : 'Sorunu Paylaş'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          {/* View Problems Card */}
          <Card className="bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm border border-gray-200 dark:border-gray-700">
            <CardHeader className="text-center pb-2">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <Eye className="w-8 h-8 text-white" />
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900 dark:text-white">Sorunları Görüntüle</CardTitle>
              <CardDescription className="text-gray-600 dark:text-gray-400">
                Topluluktan gelen sorunları incele, yardım et
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center space-y-2">
                <p className="text-3xl font-bold text-gray-900 dark:text-white">{problems.length}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Toplam sorun</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Problems Section */}
        <Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="recent" className="flex items-center space-x-2">
                    <MessageSquare className="w-4 h-4" />
                    <span>Son Sorunlar</span>
                  </TabsTrigger>
                  <TabsTrigger value="popular" className="flex items-center space-x-2">
                    <TrendingUp className="w-4 h-4" />
                    <span>Popüler Sorunlar</span>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              
              {activeTab === "recent" && (
                <div className="flex items-center space-x-2">
                  <Filter className="w-4 h-4 text-gray-500" />
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Kategori filtrele" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.value} value={category.value}>
                          {category.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </CardHeader>
          
          <CardContent>
            <div className="space-y-4">
              {displayProblems.length > 0 ? (
                displayProblems.map((problem) => (
                  <Card key={problem.id} className="border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg mb-2 text-gray-900 dark:text-white">{problem.title}</CardTitle>
                          <CardDescription className="text-gray-600 dark:text-gray-400 line-clamp-2">
                            {problem.description}
                          </CardDescription>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700">
                        <div className="flex items-center space-x-4">
                          <Badge variant="secondary" className="text-xs">
                            {problem.is_anonymous ? 'Anonim' : problem.author_name}
                          </Badge>
                          <Badge className={`text-xs ${getCategoryColor(problem.category)}`}>
                            <Tag className="w-3 h-3 mr-1" />
                            {getCategoryLabel(problem.category)}
                          </Badge>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {formatDate(problem.created_at)}
                          </span>
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleReaction(problem.id, 'support')}
                            className="flex items-center space-x-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                          >
                            <Heart className="w-4 h-4" />
                            <span>{problem.support_count}</span>
                          </Button>
                          
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleReaction(problem.id, 'solution')}
                            className="flex items-center space-x-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                          >
                            <Lightbulb className="w-4 h-4" />
                            <span>{problem.solution_count}</span>
                          </Button>
                          
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openProblemDetail(problem)}
                            className="flex items-center space-x-1"
                          >
                            <MessageSquare className="w-4 h-4" />
                            <span>Yorumlar</span>
                          </Button>
                          
                          {problem.user_identifier === userIdentifier && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                if (window.confirm('Bu sorunu silmek istediğinizden emin misiniz?')) {
                                  handleDeleteProblem(problem.id);
                                }
                              }}
                              className="flex items-center space-x-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                            >
                              <Trash2 className="w-4 h-4" />
                              <span>Sil</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                ))
              ) : (
                <div className="text-center py-12">
                  <div className="w-24 h-24 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                    <MessageSquare className="w-12 h-12 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                    {activeTab === "recent" ? "Henüz sorun paylaşılmamış" : "Henüz popüler sorun yok"}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    {activeTab === "recent" 
                      ? "İlk sorunu paylaşan sen ol!" 
                      : "Sorunlara tepki vererek popüler hale gelmesini sağla!"
                    }
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Problem Detail Dialog */}
        {selectedProblem && (
          <Dialog open={!!selectedProblem} onOpenChange={() => setSelectedProblem(null)}>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-xl mb-2">{selectedProblem.title}</DialogTitle>
                <div className="flex items-center space-x-4 mb-4">
                  <Badge variant="secondary">
                    {selectedProblem.is_anonymous ? 'Anonim' : selectedProblem.author_name}
                  </Badge>
                  <Badge className={`${getCategoryColor(selectedProblem.category)}`}>
                    <Tag className="w-3 h-3 mr-1" />
                    {getCategoryLabel(selectedProblem.category)}
                  </Badge>
                  <span className="text-sm text-gray-500">
                    {formatDate(selectedProblem.created_at)}
                  </span>
                </div>
              </DialogHeader>
              
              <div className="space-y-6">
                <div>
                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    {selectedProblem.description}
                  </p>
                </div>
                
                <div className="flex items-center space-x-4 py-4 border-y border-gray-200 dark:border-gray-700">
                  <Button
                    variant="ghost"
                    onClick={() => handleReaction(selectedProblem.id, 'support')}
                    className="flex items-center space-x-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    <Heart className="w-5 h-5" />
                    <span>Destek Ol ({selectedProblem.support_count})</span>
                  </Button>
                  
                  <Button
                    variant="ghost"
                    onClick={() => handleReaction(selectedProblem.id, 'solution')}
                    className="flex items-center space-x-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                  >
                    <Lightbulb className="w-5 h-5" />
                    <span>Çözüm Öner ({selectedProblem.solution_count})</span>
                  </Button>
                </div>
                
                {/* Comments Section */}
                <div>
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
                    Yorumlar ({comments.length})
                  </h3>
                  
                  {/* Add Comment Form */}
                  <form onSubmit={handleSubmitComment} className="mb-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <div className="space-y-4">
                      <Textarea
                        value={commentForm.content}
                        onChange={(e) => setCommentForm({...commentForm, content: e.target.value})}
                        placeholder="Yorumunuzu yazın..."
                        rows={3}
                      />
                      
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <Switch
                            id="comment-anonymous"
                            checked={commentForm.is_anonymous}
                            onCheckedChange={(checked) => setCommentForm({...commentForm, is_anonymous: checked})}
                          />
                          <Label htmlFor="comment-anonymous" className="text-sm">Anonim yorum</Label>
                        </div>
                        
                        {!commentForm.is_anonymous && (
                          <Input
                            value={commentForm.author_name}
                            onChange={(e) => setCommentForm({...commentForm, author_name: e.target.value})}
                            placeholder="Adınız"
                            className="w-48"
                          />
                        )}
                      </div>
                      
                      <Button type="submit" size="sm" className="bg-gradient-to-r from-orange-500 to-red-500">
                        Yorum Yap
                      </Button>
                    </div>
                  </form>
                  
                  {/* Comments List */}
                  <div className="space-y-4">
                    {comments.length > 0 ? (
                      comments.map((comment) => (
                        <div key={comment.id} className="p-4 bg-white dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-600">
                          <div className="flex items-center space-x-2 mb-2">
                            <Badge variant="outline" className="text-xs">
                              {comment.is_anonymous ? 'Anonim' : comment.author_name}
                            </Badge>
                            <span className="text-xs text-gray-500 dark:text-gray-400">
                              {formatDate(comment.created_at)}
                            </span>
                          </div>
                          <p className="text-gray-700 dark:text-gray-300">{comment.content}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-center text-gray-500 dark:text-gray-400 py-8">
                        Henüz yorum yapılmamış. İlk yorumu sen yap!
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
}

export default App;