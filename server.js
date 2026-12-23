const express = require("express"); // 使用 Express 提供網頁與靜態檔案
const http = require("http"); // 使用 Node.js HTTP 模組建立伺服器
const { Server } = require("socket.io"); // 使用 Socket.IO 建立即時多人連線
const path = require("path"); // 使用路徑模組定位 public 資料夾
const app = express(); // 建立 Express 應用程式
const server = http.createServer(app); // 建立 Socket.IO 可共用的 HTTP 伺服器
const allowedOriginSetting = process.env.ALLOW_ORIGIN || "*"; // 讀取跨網域允許來源設定
const allowedOrigins = allowedOriginSetting === "*" ? "*" : allowedOriginSetting.split(",").map((origin) => origin.trim()).filter(Boolean); // 支援單一或多個逗號分隔來源
const io = new Server(server, { cors: { origin: allowedOrigins, methods: ["GET", "POST"] } }); // 設定 Socket.IO 的跨網域來源與方法
const publicDirectory = path.join(__dirname, "public"); // 設定網頁靜態檔案所在資料夾
app.use((request, response, next) => { // 為 Express 預覽頁面設定跨網域回應標頭
  if (allowedOrigins === "*") response.setHeader("Access-Control-Allow-Origin", "*"); // 未限制來源時允許所有來源
  else if (typeof request.headers.origin === "string" && allowedOrigins.includes(request.headers.origin)) response.setHeader("Access-Control-Allow-Origin", request.headers.origin); // 來源位於白名單時回傳該來源
  next(); // 繼續處理靜態檔案請求
}); // 結束 Express 跨網域中介層
app.use(express.static(publicDirectory)); // 提供 public 資料夾中的網頁與資源
const port = Number(process.env.PORT) || 3000; // 從環境變數讀取埠號，未設定時使用 3000
const teacherKey = process.env.TEACHER_KEY || ""; // 從環境變數讀取老師重置密碼
const players = new Map(); // 在記憶體保存目前連線玩家資料
const rank = []; // 在記憊體保存完成順序與排行榜
let gameStartedAt = Date.now(); // 記錄伺服器開局時間作為計時基準
function isFiniteNumber(value) { // 驗證數值是否為有限數字
  return typeof value === "number" && Number.isFinite(value); // 只接受 JavaScript 有限數字
} // 結束有限數字驗證函式
function isValidNickname(nickname) { // 驗證暱稱是否符合伺服器規則
  if (typeof nickname !== "string") return false; // 暱稱必須是文字字串
  const normalized = nickname.trim(); // 移除暱稱前後空白後再驗證
  return normalized.length > 0 && Array.from(normalized).length <= 12; // 暱稱不可為空且最多十二個字元
} // 結束暱稱驗證函式
function isValidIntegerInRange(value, minimum, maximum) { // 驗證整數是否落在指定範圍
  return isFiniteNumber(value) && Number.isInteger(value) && value >= minimum && value <= maximum; // 確認數值、整數與上下界
} // 結束整數範圍驗證函式
function sanitizePosition(data) { // 只取出並驗證可接受的位置欄位
  if (!data || !isFiniteNumber(data.x) || !isFiniteNumber(data.z) || !isFiniteNumber(data.facing)) return null; // 缺少欄位或欄位不是數字時拒絕
  if (data.x < -1000 || data.x > 1000 || data.z < -1000 || data.z > 1000) return null; // 限制角色座標在地圖合理範圍
  if (data.facing < -Math.PI * 2 || data.facing > Math.PI * 2) return null; // 限制面向角度於兩圈以內
  return { x: Math.round(data.x * 100) / 100, z: Math.round(data.z * 100) / 100, facing: Math.round(data.facing * 1000) / 1000 }; // 正規化座標與面向精度
} // 結束位置資料清理函式
function broadcastPositions() { // 將記憶體中的所有玩家位置廣播給大家
  const positions = Array.from(players.values()).map((player) => ({ // 將玩家 Map 轉成可傳輸陣列
    id: player.id, // 提供 Socket 玩家識別值
    nickname: player.nickname, // 提供玩家暱稱
    characterId: player.characterId, // 提供角色編號
    x: player.x, // 提供水平位置
    z: player.z, // 提供深度位置
    facing: player.facing // 提供角色面向角度
  })); // 結束玩家位置陣列轉換
  io.emit("positions", positions); // 每 0.1 秒把所有玩家位置送給所有連線
} // 結束位置廣播函式
function broadcastRank() { // 有排行榜變化時廣播目前排名
  io.emit("rank", rank.map((entry, index) => ({ // 將記憶體排行榜轉成帶名次的資料
    rank: index + 1, // 設定排行榜名次
    id: entry.id, // 提供完成玩家的識別值
    nickname: entry.nickname, // 提供完成玩家的暱稱
    firstTryCorrect: entry.firstTryCorrect, // 提供第一次就答對題數
    elapsedMilliseconds: entry.elapsedMilliseconds // 提供伺服器計時的完成用時
  }))); // 結束排行榜廣播
} // 結束排行榜廣播函式
function resetGameState() { // 清空本局排行榜、進度與玩家位置
  rank.splice(0, rank.length); // 清空記憶體中的完成排行榜
  gameStartedAt = Date.now(); // 用伺服器時間重新記錄開局時間
  players.forEach((player) => { // 重置所有目前連線玩家的遊戲狀態
    player.x = 0; // 將玩家水平位置歸零
    player.z = 0; // 將玩家深度位置歸零
    player.facing = 0; // 將玩家面向歸零
    player.correctCount = 0; // 清空答對題數
    player.firstTryCorrect = 0; // 清空第一次就答對題數
    player.completed = false; // 清除本局完成旗標
  }); // 結束玩家狀態重置
  broadcastRank(); // 廣播清空後的排行榜
  broadcastPositions(); // 廣播重置後的玩家位置
  io.emit("reset", { gameStartedAt: gameStartedAt }); // 通知所有連線開始新一局
} // 結束新局重置函式
io.on("connection", (socket) => { // 玩家建立 Socket.IO 連線時處理事件
  socket.on("join", (data, acknowledgement) => { // 接收玩家暱稱與角色編號加入請求
    if (!data || !isValidNickname(data.nickname) || !isValidIntegerInRange(data.characterId, 0, 7)) { // 檢查暱稱與角色編號
      if (typeof acknowledgement === "function") acknowledgement({ ok: false, error: "暱稱或角色編號無效" }); // 回傳加入失敗訊息
      return; // 不建立無效玩家資料
    } // 結束加入資料驗證
    const nickname = data.nickname.trim(); // 正規化暱稱後建立玩家資料
    players.set(socket.id, { // 使用 Socket ID 作為記憶體玩家識別值
      id: socket.id, // 保存玩家連線識別值
      nickname: nickname, // 保存玩家暱稱
      characterId: data.characterId, // 保存角色編號
      x: 0, // 設定初始水平位置
      z: 0, // 設定初始深度位置
      facing: 0, // 設定初始面向角度
      correctCount: 0, // 初始化答對題數
      firstTryCorrect: 0, // 初始化第一次就答對題數
      completed: false // 初始化本局完成狀態
    }); // 結束玩家資料建立
    if (typeof acknowledgement === "function") acknowledgement({ ok: true, id: socket.id, gameStartedAt: gameStartedAt }); // 回傳加入成功與伺服器開局時間
    broadcastPositions(); // 有新玩家加入時立即廣播一次位置
  }); // 結束 join 事件處理
  socket.on("move", (data) => { // 接收玩家位置與面向更新
    const player = players.get(socket.id); // 找出送出移動資料的玩家
    if (!player) return; // 尚未加入者不得更新位置
    const position = sanitizePosition(data); // 驗證並清理移動座標
    if (!position) return; // 無效移動資料直接忽略
    player.x = position.x; // 更新玩家水平位置
    player.z = position.z; // 更新玩家深度位置
    player.facing = position.facing; // 更新玩家面向角度
  }); // 結束 move 事件處理
  socket.on("progress", (data, acknowledgement) => { // 接收答題進度並記錄完成排名
    const player = players.get(socket.id); // 找出送出進度資料的玩家
    if (!player) { // 尚未加入者不能送進度
      if (typeof acknowledgement === "function") acknowledgement({ ok: false, error: "請先加入遊戲" }); // 回傳尚未加入訊息
      return; // 結束未加入玩家的處理
    } // 結束玩家加入判斷
    if (!data || !isValidIntegerInRange(data.correctCount, 0, 6) || !isValidIntegerInRange(data.firstTryCorrect, 0, 6)) { // 驗證兩個題數欄位
      if (typeof acknowledgement === "function") acknowledgement({ ok: false, error: "答題進度無效" }); // 回傳答題進度失敗訊息
      return; // 忽略無效進度資料
    } // 結束答題進度資料驗證
    if (data.firstTryCorrect > data.correctCount) { // 第一次答對題數不得高於總答對題數
      if (typeof acknowledgement === "function") acknowledgement({ ok: false, error: "第一次答對題數不能大於答對題數" }); // 回傳資料衝突訊息
      return; // 忽略不合理進度
    } // 結束進度合理性驗證
    player.correctCount = data.correctCount; // 更新玩家答對題數
    player.firstTryCorrect = data.firstTryCorrect; // 更新玩家第一次答對題數
    let rankChanged = false; // 記錄本次進度是否造成排名變化
    if (player.correctCount === 6 && !player.completed) { // 六題全對且尚未記錄完成時建立排名
      player.completed = true; // 只記錄一次完成結果
      const elapsedMilliseconds = Math.max(0, Date.now() - gameStartedAt); // 使用伺服器時間計算開局至完成用時
      rank.push({ id: player.id, nickname: player.nickname, firstTryCorrect: player.firstTryCorrect, elapsedMilliseconds: elapsedMilliseconds }); // 加入伺服器記憽的完成順序
      rankChanged = true; // 標記排行榜已有變化
    } // 結束六題完成判定
    if (rankChanged) broadcastRank(); // 排名或完成順序變化時立即廣播
    if (typeof acknowledgement === "function") acknowledgement({ ok: true, completed: player.completed, correctCount: player.correctCount, firstTryCorrect: player.firstTryCorrect }); // 回傳目前進度結果
  }); // 結束 progress 事件處理
  socket.on("reset", (data, acknowledgement) => { // 接收老師的重置要求與密碼
    const suppliedKey = data && typeof data.teacherKey === "string" ? data.teacherKey : ""; // 取出老師密碼欄位
    if (!teacherKey || suppliedKey !== teacherKey) { // 未設定密碼或密碼不符時拒絕重置
      if (typeof acknowledgement === "function") acknowledgement({ ok: false, error: "老師密碼無效" }); // 回傳重置失敗訊息
      return; // 不重置任何遊戲狀態
    } // 結束老師密碼驗證
    resetGameState(); // 密碼正確時清空本局狀態
    if (typeof acknowledgement === "function") acknowledgement({ ok: true, gameStartedAt: gameStartedAt }); // 回傳重置成功與新開局時間
  }); // 結束 reset 事件處理
  socket.on("disconnect", () => { // 玩家斷線時移除記憶體資料
    players.delete(socket.id); // 從目前玩家清單移除斷線玩家
    broadcastPositions(); // 玩家離開後立即更新其他人的位置
  }); // 結束 disconnect 事件處理
}); // 結束 Socket.IO 連線處理
setInterval(broadcastPositions, 100); // 每 0.1 秒廣播一次全部玩家位置
server.listen(port, "0.0.0.0", () => { // 在所有網路介面上啟動伺服器
  console.log(`多人遊戲伺服器已啟動：http://0.0.0.0:${port}`); // 顯示伺服器埠號與啟動結果
  console.log(`允許來源：${allowedOriginSetting}`); // 顯示目前的跨網域來源設定
}); // 結束伺服器啟動
