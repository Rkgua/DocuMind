import { useState, useRef, useCallback, useEffect } from "react";
import "./App.css";
import Sidebar from "./components/Sidebar";
import ChatArea from "./components/ChatArea";

function App() {
  //状态管理部分
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 900px)").matches);
  const [sidebarOpen, setSidebarOpen] = useState(!mobile);
  const [importTab, setImportTab] = useState(null);
  const [light, setLight] = useState(() => localStorage.getItem("documind-theme") === "light");
  const libraryRef = useRef(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [mode, setMode] = useState('documents');
  const [messages, setMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedDocs, setSelectedDocs] = useState([]);
  const [totalDocIds, setTotalDocIds] = useState([]);
  const [references, setReferences] = useState({});
  const [sessionId, setSessionId] = useState(null);
  const [robotStatus, setRobotStatus] = useState("entrance");
  const abortControllerRef = useRef(null);
  const robotStatusTimerRef = useRef(null);

  const setRobotStatusFor = useCallback((status, duration = 0) => {
    if (robotStatusTimerRef.current) {
      clearTimeout(robotStatusTimerRef.current);
      robotStatusTimerRef.current = null;
    }
    setRobotStatus(status);
    if (duration > 0) {
      robotStatusTimerRef.current = setTimeout(() => {
        setRobotStatus("idle");
        robotStatusTimerRef.current = null;
      }, duration);
    }
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 900px)");
    function resize(event) {
      setMobile(event.matches);
      setSidebarOpen(!event.matches);
    }
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);

  useEffect(() => {
    robotStatusTimerRef.current = setTimeout(() => setRobotStatus("idle"), 1800);
    return () => {
      if (robotStatusTimerRef.current) {
        clearTimeout(robotStatusTimerRef.current);
      }
    };
  }, []);

  // Only the idle companion naps. Scrolling and keyboard activity wake it.
  useEffect(() => {
    if (robotStatus !== "idle" && robotStatus !== "sleepy") return;
    let timer;
    function reset() {
      clearTimeout(timer);
      if (robotStatus === "sleepy") setRobotStatus("idle");
      else timer = setTimeout(() => setRobotStatus("sleepy"), 75000);
    }
    if (robotStatus === "idle") reset();
    const events = ["pointerdown", "keydown", "scroll"];
    events.forEach(name => window.addEventListener(name, reset, true));
    return () => {
      clearTimeout(timer);
      events.forEach(name => window.removeEventListener(name, reset, true));
    };
  }, [robotStatus]);

  const handleInputActivity = useCallback(
    (active) => {
      if (!isStreaming) {
        setRobotStatusFor(active ? "listening" : "idle");
      }
    },
    [isStreaming, setRobotStatusFor],
  );

  // 用户发送后进入思考，收到首个流式片段后进入输出状态
  const handleSend = useCallback(
    async (text) => {
      if (abortControllerRef.current) return;
      const userMsg = { role: "user", content: text };
      setMessages((prev) => [...prev, userMsg]);

      setIsStreaming(true);
      setRobotStatusFor("thinking");
      const aiMsgId = crypto.randomUUID();
      const aiMsg = { role: "assistant", content: "", id: aiMsgId };
      setMessages((prev) => [...prev, aiMsg]);

      // 处理流式请求的关键，确保在用户点击“停止”或组件卸载时，
      // 能立刻中断正在进行的网络请求，防止内存泄漏和状态错乱
      const controller = new AbortController();
      abortControllerRef.current = controller;
      let hasOutput = false;
      let terminalStatusSet = false;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            // 全选时传 null（后端用全部文档），部分勾选时才传具体 ID
            document_ids:
              selectedDocs.length === totalDocIds.length ? null : selectedDocs,
            session_id: sessionId,
            mode,
          }),
          signal: controller.signal,
        });

        if (!response.ok) throw new Error("Network error");

        // 读取响应头的 session_id
        const newSessionId = response.headers.get("X-Session-Id");
        if (abortControllerRef.current !== controller) return;
        if (newSessionId) setSessionId(newSessionId);

        const savedMessageId = response.headers.get("X-Message-Id");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullContent = "";

        while (true) {
          const { done, value } = await reader.read();
          if (abortControllerRef.current !== controller) return;
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          if (chunk && !hasOutput) {
            hasOutput = true;
            setRobotStatusFor("responding");
          }
          fullContent += chunk;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMsgId ? { ...m, content: fullContent } : m,
            ),
          );
        }

        if (abortControllerRef.current !== controller) return;
        setHistoryVersion(v => v + 1);
        // 流结束后获取引用来源
        try {
          const refRes = await fetch(
            `/api/chat/${savedMessageId}/references`,
            {
              signal: controller.signal,
            },
          );
          if (refRes.ok) {
            const refData = await refRes.json();
            if (abortControllerRef.current !== controller) return;
            setReferences((prev) => ({
              ...prev,
              [aiMsgId]: refData.sources || [],
            }));
          }
        } catch {
          // 引用数据可选，获取失败不影响主流程
        }
        if (controller.signal.aborted || abortControllerRef.current !== controller) return;
        terminalStatusSet = true;
        setRobotStatusFor("success", 1600);
      } catch (err) {
        if (abortControllerRef.current !== controller) return;
        setMessages(prev => prev.map(m => m.id === aiMsgId ? { ...m, status: err.name === "AbortError" ? "stopped" : "error", retryText: text } : m));
        if (err.name !== "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiMsgId
                ? { ...m, content: m.content || "请求失败，请重试。" }
                : m,
            ),
          );
          terminalStatusSet = true;
          setRobotStatusFor("error", 1900);
        }
      } finally {
        if (abortControllerRef.current === controller) {
          setIsStreaming(false);
          if (!terminalStatusSet) setRobotStatus("idle");
          abortControllerRef.current = null;
        }
      }
    },
    [selectedDocs, totalDocIds, sessionId, mode, setRobotStatusFor],
  );

  const handleStop = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  const handleNewChat = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
    setRobotStatus("idle");
    setMessages([]);
    setReferences({});
    setSessionId(null);
  }, []);

  const handleLoadHistory = useCallback((historyMessages, histId) => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
    setRobotStatus("idle");
    // 给历史消息补 id（用于参考来源匹配）
    const withIds = historyMessages.map((msg, i) => ({
      ...msg,
      id: msg.id || `hist_${i}`,
    }));
    setMessages(withIds);
    setSessionId(histId);
    setReferences(Object.fromEntries(withIds.map(m => [m.id, m.sources || []])));
  }, []);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  function openLibrary() {
    setSidebarOpen(true);
    requestAnimationFrame(() => libraryRef.current?.focus());
  }

  function toggleTheme() {
    setLight(!light);
    localStorage.setItem("documind-theme", light ? "dark" : "light");
  }

  return (
    <div className="app-container" data-theme={light ? "light" : "dark"}>
      {mobile && sidebarOpen && <button className="sidebar-backdrop" aria-label="关闭侧栏" onClick={() => setSidebarOpen(false)} />}
      <Sidebar
        libraryRef={libraryRef}
        importTab={importTab}
        onImport={setImportTab}
        mobile={mobile}
        visible={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        historyVersion={historyVersion}
        sessionId={sessionId}
        selectedDocs={selectedDocs}
        onDocsChange={setSelectedDocs}
        onTotalDocsChange={setTotalDocIds}
        onNewChat={handleNewChat}
        onLoadHistory={handleLoadHistory}
      />
      <ChatArea
        light={light}
        onToggleTheme={toggleTheme}
        robotStatus={robotStatus}
        onGreet={() => setRobotStatusFor("wave", 2400)}
        sidebarOpen={sidebarOpen}
        inert={mobile && sidebarOpen}
        onImport={setImportTab}
        mode={mode}
        onModeChange={setMode}
        onToggleSidebar={() => setSidebarOpen(v => !v)}
        onOpenLibrary={openLibrary}
        selectedCount={selectedDocs.length}
        totalCount={totalDocIds.length}
        messages={messages}
        onSend={handleSend}
        onStop={handleStop}
        isStreaming={isStreaming}
        references={references}
        onNewChat={handleNewChat}
        onInputActivity={handleInputActivity}
      />
    </div>
  );
}

export default App;
