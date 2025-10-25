import { useState, useEffect } from "react";
import { Check, Plus, Trash2, ListTodo, Share2, Calendar, Clock, Flag, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  setDoc,
  onSnapshot,
  deleteDoc,
  updateDoc,
  Timestamp
} from "firebase/firestore";
import { format } from "date-fns";
import { ko } from "date-fns/locale";

type Priority = "high" | "medium" | "low";

type Todo = {
  id: string;
  text: string;
  completed: boolean;
  createdAt: Timestamp;
  dueDate?: Timestamp;
  priority: Priority;
};

type FilterType = "all" | "high" | "medium" | "low";

const priorityConfig = {
  high: { label: "높음", color: "text-[#FF3B30]", bgColor: "bg-[#FF3B30]/10", borderColor: "border-[#FF3B30]" },
  medium: { label: "중간", color: "text-[#FF9500]", bgColor: "bg-[#FF9500]/10", borderColor: "border-[#FF9500]" },
  low: { label: "낮음", color: "text-[#34C759]", bgColor: "bg-[#34C759]/10", borderColor: "border-[#34C759]" },
};

const Index = () => {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [filter, setFilter] = useState<FilterType>("all");
  const [listId, setListId] = useState<string>("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editDueTime, setEditDueTime] = useState("");
  const [editPriority, setEditPriority] = useState<Priority>("medium");

  // Initialize list ID from URL or create new
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedListId = params.get("list");

    if (sharedListId) {
      setListId(sharedListId);
      toast.success("공유된 리스트를 불러왔습니다");
    } else {
      // Create or get default list ID
      const defaultId = localStorage.getItem("defaultListId");
      if (defaultId) {
        setListId(defaultId);
      } else {
        const newId = crypto.randomUUID();
        setListId(newId);
        localStorage.setItem("defaultListId", newId);
      }
    }
  }, []);

  // Subscribe to Firestore changes
  useEffect(() => {
    if (!listId) return;

    const todosCollection = collection(db, "lists", listId, "todos");

    const unsubscribe = onSnapshot(todosCollection, (snapshot) => {
      const todosData: Todo[] = [];
      snapshot.forEach((doc) => {
        todosData.push({ id: doc.id, ...doc.data() } as Todo);
      });

      // Sort by priority first, then by due date
      const priorityOrder = { high: 1, medium: 2, low: 3 };
      todosData.sort((a, b) => {
        // First, sort by priority (high > medium > low)
        const priorityDiff = priorityOrder[a.priority || "medium"] - priorityOrder[b.priority || "medium"];
        if (priorityDiff !== 0) return priorityDiff;

        // If priority is same, sort by due date (earlier dates first)
        if (a.dueDate && b.dueDate) {
          return a.dueDate.seconds - b.dueDate.seconds;
        }
        // If only one has a due date, prioritize the one with due date
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;

        // If both have no due date, sort by created date (newest first)
        return b.createdAt.seconds - a.createdAt.seconds;
      });

      setTodos(todosData);
    }, (error) => {
      console.error("Error loading todos:", error);
      toast.error("할 일 목록을 불러오는데 실패했습니다");
    });

    return () => unsubscribe();
  }, [listId]);

  const addTodo = async () => {
    if (!inputValue.trim()) {
      toast.error("할 일을 입력해주세요");
      return;
    }

    try {
      const todoId = crypto.randomUUID();
      const todoRef = doc(db, "lists", listId, "todos", todoId);

      let dueDateTimestamp = null;
      if (dueDate && dueTime) {
        const dateTimeString = `${dueDate}T${dueTime}`;
        const dateObj = new Date(dateTimeString);
        dueDateTimestamp = Timestamp.fromDate(dateObj);
      } else if (dueDate) {
        const dateObj = new Date(`${dueDate}T00:00`);
        dueDateTimestamp = Timestamp.fromDate(dateObj);
      }

      const todoData: any = {
        text: inputValue,
        completed: false,
        createdAt: Timestamp.now(),
        priority: priority,
      };

      if (dueDateTimestamp) {
        todoData.dueDate = dueDateTimestamp;
      }

      await setDoc(todoRef, todoData);

      setInputValue("");
      setDueDate("");
      setDueTime("");
      setPriority("medium");
      toast.success("할 일이 추가되었습니다");
    } catch (error) {
      console.error("Error adding todo:", error);
      toast.error("할 일 추가에 실패했습니다");
    }
  };

  const shareList = () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?list=${listId}`;
    navigator.clipboard.writeText(shareUrl);
    toast.success("링크가 복사되었습니다! 다른 사람과 공유하세요");
  };

  const toggleTodo = async (id: string) => {
    try {
      const todo = todos.find((t) => t.id === id);
      if (!todo) return;

      const todoRef = doc(db, "lists", listId, "todos", id);
      await updateDoc(todoRef, {
        completed: !todo.completed,
      });
    } catch (error) {
      console.error("Error toggling todo:", error);
      toast.error("할 일 수정에 실패했습니다");
    }
  };

  const deleteTodo = async (id: string) => {
    try {
      const todoRef = doc(db, "lists", listId, "todos", id);
      await deleteDoc(todoRef);
      toast.success("할 일이 삭제되었습니다");
    } catch (error) {
      console.error("Error deleting todo:", error);
      toast.error("할 일 삭제에 실패했습니다");
    }
  };

  const startEdit = (todo: Todo) => {
    setEditingId(todo.id);
    setEditText(todo.text);
    setEditPriority(todo.priority);
    if (todo.dueDate) {
      const date = todo.dueDate.toDate();
      setEditDueDate(format(date, "yyyy-MM-dd"));
      setEditDueTime(format(date, "HH:mm"));
    } else {
      setEditDueDate("");
      setEditDueTime("");
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText("");
    setEditDueDate("");
    setEditDueTime("");
    setEditPriority("medium");
  };

  const saveEdit = async (id: string) => {
    if (!editText.trim()) {
      toast.error("할 일을 입력해주세요");
      return;
    }

    try {
      const todoRef = doc(db, "lists", listId, "todos", id);

      let dueDateTimestamp = null;
      if (editDueDate && editDueTime) {
        const dateTimeString = `${editDueDate}T${editDueTime}`;
        const dateObj = new Date(dateTimeString);
        dueDateTimestamp = Timestamp.fromDate(dateObj);
      } else if (editDueDate) {
        const dateObj = new Date(`${editDueDate}T00:00`);
        dueDateTimestamp = Timestamp.fromDate(dateObj);
      }

      const updateData: any = {
        text: editText,
        priority: editPriority,
      };

      if (dueDateTimestamp) {
        updateData.dueDate = dueDateTimestamp;
      } else {
        updateData.dueDate = null;
      }

      await updateDoc(todoRef, updateData);

      cancelEdit();
      toast.success("할 일이 수정되었습니다");
    } catch (error) {
      console.error("Error updating todo:", error);
      toast.error("할 일 수정에 실패했습니다");
    }
  };

  const filteredTodos = todos.filter((todo) => {
    if (filter === "high") return todo.priority === "high";
    if (filter === "medium") return todo.priority === "medium";
    if (filter === "low") return todo.priority === "low";
    return true;
  });

  const highCount = todos.filter((todo) => todo.priority === "high").length;
  const mediumCount = todos.filter((todo) => todo.priority === "medium").length;
  const lowCount = todos.filter((todo) => todo.priority === "low").length;
  const completedCount = todos.filter((todo) => todo.completed).length;
  const completionPercentage = todos.length > 0 ? Math.round((completedCount / todos.length) * 100) : 0;

  return (
    <main className="min-h-screen py-8 px-4">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <header className="mb-8 text-center animate-fade-in glass-header rounded-3xl p-6">
          <div className="mb-4 inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-primary shadow-card">
            <ListTodo className="w-8 h-8 text-primary-foreground" />
          </div>
          <h1 className="text-4xl font-bold text-white drop-shadow-lg mb-2">
            할 일 관리
          </h1>
          <p className="text-white/90 drop-shadow">
            오늘 해야 할 일을 정리하고 관리하세요
          </p>
        </header>

        {/* Progress Bar */}
        {todos.length > 0 && (
          <section className="mb-6 animate-fade-in" style={{ animationDelay: "0.05s" }}>
            <div className="glass-card rounded-3xl p-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-white drop-shadow">
                  진행률
                </span>
                <span className="text-2xl font-bold text-white drop-shadow-lg">
                  {completionPercentage}%
                </span>
              </div>
              <Progress value={completionPercentage} className="h-3 glass-progress" />
              <p className="text-xs text-white/80 mt-2 text-center drop-shadow">
                {completedCount} / {todos.length} 완료
              </p>
            </div>
          </section>
        )}

        {/* Input Section */}
        <section className="mb-6 animate-fade-in" style={{ animationDelay: "0.1s" }}>
          <div className="glass-card rounded-3xl p-4 transition-all duration-300 hover:shadow-hover">
            <div className="flex flex-col gap-3">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && addTodo()}
                placeholder="새로운 할 일을 입력하세요..."
                className="border-input focus-visible:ring-primary"
              />
              <div className="flex gap-3 flex-wrap">
                <div className="flex items-center gap-2 flex-1 min-w-[150px]">
                  <Calendar className="w-4 h-4 text-muted-foreground" />
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="border-input focus-visible:ring-primary"
                  />
                </div>
                <div className="flex items-center gap-2 flex-1 min-w-[150px]">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <Input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="border-input focus-visible:ring-primary"
                  />
                </div>
              </div>
              <div className="flex gap-3 items-center flex-wrap">
                <div className="flex items-center gap-2">
                  <Flag className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">중요도:</span>
                </div>
                <div className="flex gap-2 flex-1">
                  {(["high", "medium", "low"] as Priority[]).map((p) => (
                    <Button
                      key={p}
                      variant="outline"
                      size="sm"
                      onClick={() => setPriority(p)}
                      className={`${
                        priority === p
                          ? `${priorityConfig[p].bgColor} ${priorityConfig[p].borderColor} border-2`
                          : "hover:bg-white/10"
                      }`}
                    >
                      <Flag className={`w-3 h-3 mr-1 ${priorityConfig[p].color}`} />
                      <span className={priorityConfig[p].color}>{priorityConfig[p].label}</span>
                    </Button>
                  ))}
                </div>
                <Button
                  onClick={addTodo}
                  className="bg-gradient-primary hover:opacity-90 transition-all shadow-card hover:scale-105 active:scale-95"
                >
                  <Plus className="w-5 h-5 mr-2" />
                  추가
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Filter Section */}
        <section className="mb-6 animate-fade-in" style={{ animationDelay: "0.2s" }}>
          <div className="flex items-center justify-between glass-card rounded-3xl p-4">
            <div className="flex gap-2 flex-wrap">
              <Button
                variant={filter === "all" ? "default" : "outline"}
                onClick={() => setFilter("all")}
                className={`${filter === "all" ? "bg-gradient-primary" : ""} transition-all hover:scale-105 active:scale-95`}
                size="sm"
              >
                전체 ({todos.length})
              </Button>
              <Button
                variant={filter === "high" ? "default" : "outline"}
                onClick={() => setFilter("high")}
                className={`${
                  filter === "high"
                    ? `${priorityConfig.high.bgColor} ${priorityConfig.high.borderColor} border-2`
                    : "hover:bg-white/10"
                } transition-all hover:scale-105 active:scale-95`}
                size="sm"
              >
                <Flag className={`w-3 h-3 mr-1 ${priorityConfig.high.color}`} />
                <span className={filter === "high" ? priorityConfig.high.color : ""}>
                  높음 ({highCount})
                </span>
              </Button>
              <Button
                variant={filter === "medium" ? "default" : "outline"}
                onClick={() => setFilter("medium")}
                className={`${
                  filter === "medium"
                    ? `${priorityConfig.medium.bgColor} ${priorityConfig.medium.borderColor} border-2`
                    : "hover:bg-white/10"
                } transition-all hover:scale-105 active:scale-95`}
                size="sm"
              >
                <Flag className={`w-3 h-3 mr-1 ${priorityConfig.medium.color}`} />
                <span className={filter === "medium" ? priorityConfig.medium.color : ""}>
                  중간 ({mediumCount})
                </span>
              </Button>
              <Button
                variant={filter === "low" ? "default" : "outline"}
                onClick={() => setFilter("low")}
                className={`${
                  filter === "low"
                    ? `${priorityConfig.low.bgColor} ${priorityConfig.low.borderColor} border-2`
                    : "hover:bg-white/10"
                } transition-all hover:scale-105 active:scale-95`}
                size="sm"
              >
                <Flag className={`w-3 h-3 mr-1 ${priorityConfig.low.color}`} />
                <span className={filter === "low" ? priorityConfig.low.color : ""}>
                  낮음 ({lowCount})
                </span>
              </Button>
            </div>
            <Button
              onClick={shareList}
              variant="outline"
              size="sm"
              className="gap-2 transition-all hover:scale-105 active:scale-95"
            >
              <Share2 className="w-4 h-4" />
              공유
            </Button>
          </div>
        </section>

        {/* Todos List */}
        <section className="space-y-3">
          {filteredTodos.length === 0 ? (
            <div className="glass-card rounded-3xl p-12 text-center animate-fade-in">
              <div className="mb-4 inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/20">
                <Check className="w-8 h-8 text-white" />
              </div>
              <p className="text-white/90 drop-shadow">
                {filter === "high"
                  ? "중요도가 높은 할 일이 없습니다"
                  : filter === "medium"
                  ? "중요도가 중간인 할 일이 없습니다"
                  : filter === "low"
                  ? "중요도가 낮은 할 일이 없습니다"
                  : "할 일을 추가해보세요"}
              </p>
            </div>
          ) : (
            filteredTodos.map((todo, index) => (
              <div
                key={todo.id}
                className={`glass-card rounded-3xl p-4 transition-all duration-300 hover:shadow-hover hover:scale-[1.02] animate-slide-in group border-l-4 ${
                  priorityConfig[todo.priority || "medium"].borderColor
                }`}
                style={{ animationDelay: `${index * 0.05}s` }}
              >
                {editingId === todo.id ? (
                  // Edit Mode
                  <div className="flex flex-col gap-3 animate-scale-in">
                    <Input
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      className="text-foreground bg-white/90"
                      placeholder="할 일을 입력하세요"
                    />
                    <div className="flex gap-2 flex-wrap">
                      <Input
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        className="flex-1 text-foreground bg-white/90"
                      />
                      <Input
                        type="time"
                        value={editDueTime}
                        onChange={(e) => setEditDueTime(e.target.value)}
                        className="flex-1 text-foreground bg-white/90"
                      />
                    </div>
                    <div className="flex gap-2 flex-wrap items-center">
                      {(["high", "medium", "low"] as Priority[]).map((p) => (
                        <Button
                          key={p}
                          variant="outline"
                          size="sm"
                          onClick={() => setEditPriority(p)}
                          className={`${
                            editPriority === p
                              ? `${priorityConfig[p].bgColor} ${priorityConfig[p].borderColor} border-2`
                              : "hover:bg-white/10"
                          }`}
                        >
                          <Flag className={`w-3 h-3 mr-1 ${priorityConfig[p].color}`} />
                          <span className={priorityConfig[p].color}>{priorityConfig[p].label}</span>
                        </Button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => saveEdit(todo.id)}
                        size="sm"
                        className="bg-gradient-primary hover:opacity-90 transition-all hover:scale-105 active:scale-95"
                      >
                        <Check className="w-4 h-4 mr-1" />
                        저장
                      </Button>
                      <Button
                        onClick={cancelEdit}
                        size="sm"
                        variant="outline"
                        className="hover:bg-white/10 transition-all hover:scale-105 active:scale-95"
                      >
                        <X className="w-4 h-4 mr-1" />
                        취소
                      </Button>
                    </div>
                  </div>
                ) : (
                  // View Mode
                  <div className="flex items-start gap-4">
                    <Checkbox
                      checked={todo.completed}
                      onCheckedChange={() => toggleTodo(todo.id)}
                      className="data-[state=checked]:bg-gradient-primary data-[state=checked]:border-primary mt-0.5"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`transition-all duration-300 drop-shadow ${
                            todo.completed
                              ? "line-through text-white/60"
                              : "text-white font-medium"
                          }`}
                        >
                          {todo.text}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${
                            priorityConfig[todo.priority || "medium"].bgColor
                          } ${priorityConfig[todo.priority || "medium"].color}`}
                        >
                          <Flag className="w-3 h-3" />
                          {priorityConfig[todo.priority || "medium"].label}
                        </span>
                      </div>
                      {todo.dueDate && (
                        <div className="flex items-center gap-3 mt-2 text-xs text-white/70 drop-shadow">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            <span>
                              {format(todo.dueDate.toDate(), "yyyy년 M월 d일", { locale: ko })}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>
                              {format(todo.dueDate.toDate(), "HH:mm")}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => startEdit(todo)}
                        className="text-white hover:text-white hover:bg-white/10 transition-all hover:scale-110 active:scale-95"
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteTodo(todo.id)}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 transition-all hover:scale-110 active:scale-95"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </section>

        {/* Footer Stats */}
        {todos.length > 0 && (
          <footer className="mt-8 text-center text-sm text-muted-foreground animate-fade-in">
            총 {todos.length}개의 할 일 중 {completedCount}개 완료
          </footer>
        )}
      </div>
    </main>
  );
};

export default Index;
