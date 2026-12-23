function isTextInputFocused() { // 判斷鍵盤焦點是否位於表單輸入欄位
  const activeElement = document.activeElement; // 取得目前取得焦點的網頁元素
  return activeElement instanceof HTMLElement && (activeElement.matches("input, textarea, select") || activeElement.isContentEditable); // 輸入文字時避免方向鍵移動玩家
} // 結束輸入焦點判斷函式
function getMovementInput(p) { // 讀取方向鍵並整理成標準化輸入向量
  if (isTextInputFocused()) return null; // 編輯角色設定時停用玩家移動
  const left = p.keyIsDown(p.LEFT_ARROW) || p.keyIsDown(65); // 讀取左方向鍵或 A 鍵
  const right = p.keyIsDown(p.RIGHT_ARROW) || p.keyIsDown(68); // 讀取右方向鍵或 D 鍵
  const up = p.keyIsDown(p.UP_ARROW) || p.keyIsDown(87); // 讀取上方向鍵或 W 鍵
  const down = p.keyIsDown(p.DOWN_ARROW) || p.keyIsDown(83); // 讀取下方向鍵或 S 鍵
  const x = Number(right) - Number(left); // 計算左右移動輸入
  const y = Number(up) - Number(down); // 計算前後移動輸入
  const magnitude = Math.hypot(x, y); // 計算斜向輸入長度
  return magnitude > 0 ? { x: x / magnitude, y: y / magnitude } : null; // 正規化斜向輸入避免移動加速
} // 結束方向鍵輸入函式
function drawStampLabels(p) { // 將集章地點標籤投影到 p5.js 畫布
  const labels = getStampOverlayData(); // 取得各集章標籤的螢幕座標與狀態
  p.push(); // 暫存 p5.js 繪圖樣式
  p.rectMode(p.CENTER); // 以標籤中心作為圓角矩形定位點
  p.textAlign(p.CENTER, p.CENTER); // 將標籤文字置中
  p.textStyle(p.BOLD); // 使用粗體提升標籤可讀性
  p.textSize(14); // 設定標籤文字大小
  labels.forEach((label) => { // 逐一繪製畫面內的集章標籤
    if (!label.visible) return; // 略過畫面範圍外或攝影機後方的標籤
    const title = `${label.collected ? "✓ " : ""}${String(label.id).padStart(2, "0")} · ${label.name}`; // 組合集章編號與地點名稱
    const labelWidth = Math.max(label.width, p.textWidth(title) + 28); // 依文字長度計算膠囊標籤寬度
    p.noStroke(); // 移除標籤外框
    p.fill(255, 255, 255, 245); // 設定白色膠囊標籤底色
    p.rect(label.x, label.y, labelWidth, 32, 16); // 繪製白色圓角膠囊
    p.fill(40, 56, 58); // 設定標籤文字顏色
    p.text(title, label.x, label.y); // 繪製編號與地點名稱
  }); // 結束標籤繪製
  p.pop(); // 還原 p5.js 繪圖樣式
} // 結束集章標籤繪製函式
new p5((p) => { // 使用 p5.js 實例模式建立獨立的主動畫迴圈
  p.setup = () => { // 初始化 p5.js 畫布與場景
    const overlayCanvas = p.createCanvas(p.windowWidth, p.windowHeight); // 建立透明的標籤覆蓋畫布
    p.pixelDensity(1); // 讓 p5.js 畫布座標與視窗座標一致
    overlayCanvas.addClass("p5-overlay"); // 將 p5.js 畫布放在 3D 場景上方
    overlayCanvas.elt.style.pointerEvents = "none"; // 讓滑鼠事件穿透標籤畫布到 3D 場景
    createIslandScene(); // 建立水面、平台、造景與人物
    initializePlayerControls(); // 建立玩家角色並啟用角色設定面板
  }; // 結束 p5.js 初始化
  p.draw = () => { // 由 p5.js 實例主迴圈更新與繪製每一影格
    p.clear(); // 清除前一影格的 p5.js 標籤與文字
    renderIslandScene(p.deltaTime / 1000, getMovementInput(p)); // 更新鍵盤輸入、玩家、攝影機與 Three.js 場景
    drawStampLabels(p); // 使用 p5.js 繪製集章點白色膠囊標籤
  }; // 結束 p5.js 主迴圈
  p.keyPressed = () => { // 攔截方向鍵以避免瀏覽器頁面捲動
    if (!isTextInputFocused() && [p.LEFT_ARROW, p.RIGHT_ARROW, p.UP_ARROW, p.DOWN_ARROW].includes(p.keyCode)) return false; // 將未輸入表單時的方向鍵保留給遊戲角色控制
  }; // 結束方向鍵事件
  p.windowResized = () => { // 視窗尺寸改變時同步調整兩個畫布
    p.resizeCanvas(p.windowWidth, p.windowHeight); // 更新 p5.js 標籤畫布尺寸
    resizeIslandScene(); // 更新 Three.js 畫布與攝影機比例
  }; // 結束視窗尺寸事件
}); // 結束 p5.js 實例
