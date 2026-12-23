let islandScene; // 保存 Three.js 場景物件
let islandCamera; // 保存透視攝影機
let islandRenderer; // 保存 WebGL 繪圖器
let cameraFocus; // 保存平滑跟隨玩家的攝影機焦點
let islandClock = 0; // 記錄場景動畫經過時間
let viewSize = 54; // 設定滑鼠滾輪可調整的攝影機視距
let cameraElevation = 36; // 設定攝影機初始俯視角度
let cameraAzimuth = Math.atan2(0.62, 0.78); // 設定攝影機初始水平旋轉角度
let cameraDragging = false; // 記錄是否正在按住左鍵旋轉攝影機
let previousPointerX = 0; // 記錄拖曳期間前一個滑鼠水平位置
let previousPointerY = 0; // 記錄拖曳期間前一個滑鼠垂直位置
let dragStartX = 0; // 記錄左鍵按下時的水平位置
let dragStartY = 0; // 記錄左鍵按下時的垂直位置
let cameraDragMoved = false; // 記錄左鍵是否已移動到旋轉攝影機的距離
let movingPeople = []; // 保存沿路點行走或騎車的人物
let walkableSurfaces = []; // 保存可讓玩家點擊行走的平台與橋面
let walkableRegions = []; // 保存平台與橋面的平面行走範圍
let obstacleColliders = []; // 保存樹木、長椅與路燈的碰撞圓
let playerCharacter = null; // 保存可由玩家控制的角色
let playerPath = []; // 保存玩家前往目的地的路點
let playerPathIndex = 0; // 記錄玩家目前前往的路點編號
let playerDestination = null; // 保存玩家目前選取的目的地
let playerNicknameSprite = null; // 保存顯示玩家暱稱的標籤
const islandCenters = [-16, -8, 0, 8, 16]; // 定義五座平台的水平中心位置
const islandTop = 1.08; // 定義平台草地表面高度
const playerRadius = 0.22; // 設定玩家角色的碰撞半徑
let stampLocations = []; // 保存五個集章地點、標籤與收集狀態
function createIslandScene() { // 建立整個低多邊形水上公園
  walkableSurfaces = []; // 清空可行走區域清單
  walkableRegions = []; // 清空平台與橋面行走範圍
  obstacleColliders = []; // 清空場景障礙碰撞資料
  stampLocations = []; // 清空先前的集章地點資料
  islandScene = new THREE.Scene(); // 建立 Three.js 場景
  islandScene.background = new THREE.Color(0xaee2ed); // 設定淡藍色環境背景
  islandScene.fog = new THREE.Fog(0xaee2ed, 36, 90); // 以柔和霧氣融合遠方水面
  islandRenderer = new THREE.WebGLRenderer({ antialias: true }); // 建立具抗鋸齒效果的 WebGL 繪圖器
  islandRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 限制高解析螢幕的繪圖負擔
  islandRenderer.setSize(window.innerWidth, window.innerHeight); // 讓畫布填滿瀏覽器視窗
  islandRenderer.shadowMap.enabled = true; // 啟用物件投影
  islandRenderer.shadowMap.type = THREE.PCFSoftShadowMap; // 使用柔和的陰影邊緣
  islandRenderer.outputEncoding = THREE.sRGBEncoding; // 以 sRGB 色彩空間輸出畫面
  islandRenderer.domElement.style.display = "block"; // 移除畫布下方的行內空白
  islandRenderer.domElement.style.cursor = "grab"; // 提示使用者可以按住左鍵拖曳旋轉
  islandRenderer.domElement.addEventListener("pointermove", moveIslandCamera); // 依滑鼠位置調整俯視角與水平旋轉
  islandRenderer.domElement.addEventListener("pointerdown", beginIslandCameraDrag); // 開始左鍵攝影機拖曳
  islandRenderer.domElement.addEventListener("pointerup", endIslandCameraDrag); // 結束左鍵攝影機拖曳
  islandRenderer.domElement.addEventListener("pointercancel", endIslandCameraDrag); // 在指標操作取消時結束拖曳
  islandRenderer.domElement.addEventListener("wheel", (event) => { zoomIslandScene(event.deltaY); event.preventDefault(); }, { passive: false }); // 在 Three.js 畫布上處理滾輪縮放
  document.body.appendChild(islandRenderer.domElement); // 將 Three.js 畫布加入網頁
  islandCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 150); // 建立透視攝影機
  cameraFocus = new THREE.Vector3(0, 0.9, 0); // 將攝影機焦點初始化於地圖中央
  positionIslandCamera(); // 將攝影機安置在右上方斜俯視位置
  const ambient = new THREE.HemisphereLight(0xe9f8ff, 0x65745c, 0.72); // 加入柔和的天空與地面環境光
  islandScene.add(ambient); // 將環境光加入場景
  const sunlight = new THREE.DirectionalLight(0xfff1d2, 1.05); // 建立溫暖的日光
  sunlight.position.set(-12, 24, 16); // 將日光放在場景左上方
  sunlight.castShadow = true; // 讓日光產生陰影
  sunlight.shadow.mapSize.set(2048, 2048); // 提高陰影貼圖解析度
  sunlight.shadow.camera.left = -24; // 設定陰影攝影機左界
  sunlight.shadow.camera.right = 24; // 設定陰影攝影機右界
  sunlight.shadow.camera.top = 24; // 設定陰影攝影機上界
  sunlight.shadow.camera.bottom = -24; // 設定陰影攝影機下界
  sunlight.shadow.bias = -0.0004; // 減少陰影表面的條紋瑕疵
  sunlight.shadow.radius = 5; // 柔化陰影輪廓
  islandScene.add(sunlight); // 將日光加入場景
  addWater(); // 建立環繞平台的淡藍色水面
  islandCenters.forEach((centerX, islandIndex) => { // 依序建立五座浮島
    addIsland(centerX, islandIndex); // 建立草地平台與黃黑斜紋側面
    addIslandProps(centerX, islandIndex); // 在每座平台配置樹木、長椅與路燈
  }); // 結束五座浮島配置
  for (let index = 0; index < islandCenters.length - 1; index += 1) { // 連接每一對相鄰平台
    addBridge((islandCenters[index] + islandCenters[index + 1]) / 2, 0); // 在相鄰平台之間建立黃色欄杆橋
  } // 結束橋梁建立迴圈
  addStampLocations(); // 在五座平台上建立可收集的集章地點
  addMovingPerson(false, 0, 0.45, 1.25, { shirtColor: 0x497daf, hairColor: 0x503329, wearsHat: false, hasBackpack: true, hasPet: true }); // 建立背背包並牽著寵物的藍衣行人
  addMovingPerson(false, 0, -0.65, 0.42, { shirtColor: 0xe36f51, hairColor: 0x30251f, wearsHat: true, hasBackpack: false, hasPet: false }); // 建立戴帽子的橘衣行人
  addMovingPerson(true, 0, 0.1, 2.6, { shirtColor: 0xf0ad43, hairColor: 0x4a3123, wearsHat: true, hasBackpack: true, hasPet: false }); // 建立戴帽背包的黃衣腳踏車騎士
  resizeIslandScene(); // 以目前視窗尺寸完成首次畫面設定
} // 結束場景建立函式
function addWater() { // 建立水面與簡單的低多邊形水波
  const waterMaterial = new THREE.MeshStandardMaterial({ color: 0x8dd3e5, roughness: 0.34, metalness: 0.05 }); // 設定清亮的淡藍色水面材質
  const water = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), waterMaterial); // 建立大型平面水域
  water.rotation.x = -Math.PI / 2; // 將平面轉為水平水面
  water.position.y = -0.34; // 將水面放在平台下方
  water.receiveShadow = true; // 讓水面承接柔和投影
  islandScene.add(water); // 將水面加入場景
  const rippleMaterial = new THREE.MeshStandardMaterial({ color: 0xb9e8ef, roughness: 0.48, transparent: true, opacity: 0.5 }); // 設定淡色水波材質
  for (let index = 0; index < 52; index += 1) { // 分散建立裝飾水波
    const ripple = new THREE.Mesh(new THREE.CircleGeometry(0.18 + (index % 4) * 0.06, 7), rippleMaterial); // 建立低多邊形圓形水波
    ripple.rotation.x = -Math.PI / 2; // 將水波平放在水面
    ripple.position.set(-23 + (index * 9.1) % 46, -0.31, -9 + (index * 5.3) % 18); // 將水波均勻散布於平台周圍
    islandScene.add(ripple); // 將水波加入場景
  } // 結束水波建立迴圈
} // 結束水面建立函式
function addIsland(centerX, islandIndex) { // 建立單座方形浮島
  const darkSideMaterial = new THREE.MeshStandardMaterial({ color: 0x252b2b, roughness: 0.82 }); // 設定深色條紋底板材質
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.2, 7.2), darkSideMaterial); // 建立平台深色厚實側邊
  base.position.set(centerX, 0.43, 0); // 將平台側邊定位於水面上方
  base.castShadow = true; // 讓平台側面投下陰影
  base.receiveShadow = true; // 讓平台側面接收陰影
  islandScene.add(base); // 將平台底座加入場景
  const grass = new THREE.Mesh(new THREE.BoxGeometry(7.28, 0.18, 7.28), new THREE.MeshStandardMaterial({ color: islandIndex === 1 ? 0x75b96a : 0x80c775, roughness: 0.92 })); // 建立略微外凸的草地頂面
  grass.position.set(centerX, islandTop - 0.09, 0); // 將草地放在底座頂端
  grass.castShadow = true; // 讓草地承接物件陰影
  grass.receiveShadow = true; // 讓草地表面接收陰影
  islandScene.add(grass); // 將草地加入場景
  walkableSurfaces.push(grass); // 將草地頂面註冊為玩家可點擊的行走區域
  walkableRegions.push({ minX: centerX - 3.56, maxX: centerX + 3.56, minZ: -3.56, maxZ: 3.56 }); // 設定平台內縮後的安全行走範圍
  const stripeMaterial = new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.72 }); // 設定黃色斜紋材質
  for (let offset = -3.1; offset <= 3.1; offset += 0.72) { // 沿平台四周排列斜紋
    addStripeBar(centerX + offset, 0.43, 3.635, stripeMaterial, false); // 製作平台前側的黃色斜紋
    addStripeBar(centerX + offset, 0.43, -3.635, stripeMaterial, false); // 製作平台後側的黃色斜紋
    addStripeBar(centerX - 3.635, 0.43, offset, stripeMaterial, true); // 製作平台左側的黃色斜紋
    addStripeBar(centerX + 3.635, 0.43, offset, stripeMaterial, true); // 製作平台右側的黃色斜紋
  } // 結束平台斜紋配置
} // 結束單座浮島建立函式
function addStripeBar(x, y, z, material, sideFace) { // 在平台側面建立一條斜置黃條
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(sideFace ? 0.08 : 0.34, 0.95, sideFace ? 0.34 : 0.08), material); // 建立狹長的黃色斜條
  stripe.position.set(x, y, z); // 將斜條放在平台深色側面
  if (sideFace) stripe.rotation.x = 0.52; // 讓左右側面的斜紋傾斜
  else stripe.rotation.z = -0.52; // 讓前後側面的斜紋傾斜
  stripe.castShadow = true; // 讓斜條產生細緻陰影
  islandScene.add(stripe); // 將斜條加入場景
} // 結束側面斜條建立函式
function addBridge(centerX, centerZ) { // 建立兩座平台之間的短橋與欄杆
  const deckMaterial = new THREE.MeshStandardMaterial({ color: 0xc98e54, roughness: 0.78 }); // 設定橋面木質顏色
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.22, 2.05), deckMaterial); // 建立窄型橋面
  deck.position.set(centerX, 0.97, centerZ); // 將橋面連接兩個平台
  deck.castShadow = true; // 讓橋面投下陰影
  deck.receiveShadow = true; // 讓橋面接收陰影
  islandScene.add(deck); // 將橋面加入場景
  walkableSurfaces.push(deck); // 將橋面註冊為玩家可點擊的行走區域
  walkableRegions.push({ minX: centerX - 0.65, maxX: centerX + 0.65, minZ: centerZ - 0.62, maxZ: centerZ + 0.62 }); // 設定橋面欄杆內的安全行走範圍
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0xffcf34, roughness: 0.58 }); // 設定醒目的黃色欄杆材質
  for (const sideZ of [-0.88, 0.88]) { // 沿橋面兩側配置欄杆
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.09, 0.09), railMaterial); // 建立水平黃色扶手
    rail.position.set(centerX, 1.75, centerZ + sideZ); // 將扶手抬高至欄杆頂端
    rail.castShadow = true; // 讓扶手產生陰影
    islandScene.add(rail); // 將扶手加入場景
    for (const postX of [-0.58, 0, 0.58]) { // 沿兩側扶手放置支柱
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.09), railMaterial); // 建立方形欄杆立柱
      post.position.set(centerX + postX, 1.37, centerZ + sideZ); // 將立柱固定在橋面邊緣
      post.castShadow = true; // 讓立柱產生陰影
      islandScene.add(post); // 將立柱加入場景
    } // 結束欄杆立柱配置
  } // 結束橋面兩側欄杆配置
} // 結束橋梁建立函式
function addStampLocations() { // 在每座平台放置一個集章地點
  const locations = [ // 設定五個景點名稱、說明與平台內位置
    { name: "西岸晨光", description: "從西側浮島欣賞淡藍水面與清晨柔光。", offsetZ: 1.5 }, // 設定第一個集章景點
    { name: "樹影步道", description: "沿著低多邊形樹木散步，感受島上的綠意。", offsetZ: 1.1 }, // 設定第二個集章景點
    { name: "紫冠花園", description: "中央花園裡的紫色樹冠是最特別的風景。", offsetZ: -1.15 }, // 設定第三個集章景點
    { name: "湖畔長椅", description: "在長椅旁稍作休息，眺望浮島之間的橋。", offsetZ: 1.15 }, // 設定第四個集章景點
    { name: "東端觀景台", description: "抵達東端平台，完成這趟水上散步旅程。", offsetZ: -0.8 } // 設定第五個集章景點
  ]; // 結束集章景點資料
  locations.forEach((location, index) => { // 依序建立五個集章圓圈
    const circle = new THREE.Mesh(new THREE.CircleGeometry(0.64, 32), new THREE.MeshBasicMaterial({ color: 0xf28b32, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })); // 建立地面的橘色集章圓圈
    circle.rotation.x = -Math.PI / 2; // 將圓形平放在平台表面
    circle.position.set(islandCenters[index], islandTop + 0.018, location.offsetZ); // 將圓圈放在各平台的指定位置
    islandScene.add(circle); // 將集章圓圈加入場景
    stampLocations.push({ id: index + 1, name: location.name, description: location.description, position: new THREE.Vector3(islandCenters[index], islandTop, location.offsetZ), marker: circle, collected: false }); // 保存集章資料與完成狀態
  }); // 結束集章圓圈建立
  updateStampProgress(); // 顯示初始集章進度
} // 結束集章地點建立函式
function addIslandProps(centerX, islandIndex) { // 為浮島加入休憩與綠化設施
  const treeSpots = [[-2.25, -2.15], [2.25, -2.05], [2.3, 2.25]]; // 設定平台上三棵樹的位置
  treeSpots.forEach((spot, treeIndex) => { // 依序建立平台上的樹
    const purpleTree = islandIndex === 1 && treeIndex === 1; // 讓中央平台的一棵樹採用紫色樹冠
    addTree(centerX + spot[0], spot[1], purpleTree); // 建立圓柱樹幹與三顆多面樹冠
  }); // 結束樹木配置
  addBench(centerX - 1.55, 2.35); // 在平台前側放置木長椅
  addBench(centerX + 1.25, -2.5); // 在平台後側放置另一張長椅
  addLamp(centerX - 2.8, 0.65); // 在平台左側放置路燈
  addLamp(centerX + 2.8, -0.75); // 在平台右側放置路燈
} // 結束平台設施配置函式
function addTree(x, z, purpleTree) { // 建立低多邊形樹木
  obstacleColliders.push({ x: x, z: z, radius: 0.76 }); // 設定樹幹與樹冠周圍的碰撞範圍
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x8f603b, roughness: 0.9 }); // 設定樹幹的暖棕色材質
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.25, 1.4, 6), trunkMaterial); // 用六角柱圓柱製作樹幹
  trunk.position.set(x, islandTop + 0.7, z); // 將樹幹底部立在草地上
  trunk.castShadow = true; // 讓樹幹投下陰影
  islandScene.add(trunk); // 將樹幹加入場景
  const canopyMaterial = new THREE.MeshStandardMaterial({ color: purpleTree ? 0x9a71c5 : 0x368b52, flatShading: true, roughness: 0.88 }); // 設定綠色或紫色多面樹冠
  const crownSizes = [[0.66, 0.8], [0.82, 1.15], [0.58, 1.48]]; // 設定三顆大小與高度不同的樹冠
  crownSizes.forEach((size, crownIndex) => { // 依序建立三顆多面球樹冠
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(size[0], 0), canopyMaterial); // 使用二十面體製作低多邊形球冠
    crown.position.set(x + (crownIndex - 1) * 0.14, islandTop + size[1] + 0.7, z + (crownIndex % 2 ? 0.02 : -0.04)); // 將三顆樹冠堆疊在樹幹上方
    crown.castShadow = true; // 讓樹冠投下柔和陰影
    islandScene.add(crown); // 將樹冠加入場景
  }); // 結束樹冠建立迴圈
} // 結束樹木建立函式
function addBench(x, z) { // 建立簡潔的低多邊形長椅
  obstacleColliders.push({ x: x, z: z, radius: 0.82 }); // 設定長椅周圍的碰撞範圍
  const wood = new THREE.MeshStandardMaterial({ color: 0xb97945, roughness: 0.78 }); // 設定木質椅板材質
  const metal = new THREE.MeshStandardMaterial({ color: 0x4d5650, roughness: 0.64 }); // 設定深灰色椅腳材質
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.13, 0.42), wood); // 建立長椅座板
  seat.position.set(x, islandTop + 0.55, z); // 將座板放在適合乘坐的高度
  seat.castShadow = true; // 讓座板產生陰影
  islandScene.add(seat); // 將座板加入場景
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.52, 0.12), wood); // 建立長椅靠背
  back.position.set(x, islandTop + 0.83, z - 0.16); // 將靠背立在座板後方
  back.castShadow = true; // 讓靠背產生陰影
  islandScene.add(back); // 將靠背加入場景
  for (const legX of [-0.58, 0.58]) { // 在座板兩側安裝椅腳
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.13), metal); // 建立方形金屬椅腳
    leg.position.set(x + legX, islandTop + 0.28, z); // 將椅腳固定在座板下方
    leg.castShadow = true; // 讓椅腳產生陰影
    islandScene.add(leg); // 將椅腳加入場景
  } // 結束椅腳配置
} // 結束長椅建立函式
function addLamp(x, z) { // 建立有發光燈罩的低多邊形路燈
  obstacleColliders.push({ x: x, z: z, radius: 0.28 }); // 設定路燈燈桿周圍的碰撞範圍
  const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x59645f, roughness: 0.62 }); // 設定路燈金屬材質
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 2.0, 6), poleMaterial); // 建立六角柱燈桿
  pole.position.set(x, islandTop + 1.0, z); // 將燈桿立在平台表面
  pole.castShadow = true; // 讓燈桿投下陰影
  islandScene.add(pole); // 將燈桿加入場景
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.08), poleMaterial); // 建立向外延伸的燈臂
  arm.position.set(x + 0.2, islandTop + 1.93, z); // 將燈臂安裝在燈桿上端
  islandScene.add(arm); // 將燈臂加入場景
  const lampMaterial = new THREE.MeshStandardMaterial({ color: 0xffedab, emissive: 0xffcf63, emissiveIntensity: 0.55, roughness: 0.35 }); // 設定暖黃色燈罩材質
  const lamp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), lampMaterial); // 建立多面體燈罩
  lamp.position.set(x + 0.42, islandTop + 1.82, z); // 將燈罩掛在燈臂末端
  lamp.castShadow = true; // 讓燈罩投下細緻陰影
  islandScene.add(lamp); // 將燈罩加入場景
} // 結束路燈建立函式
function makeRod(parent, start, end, radius, material) { // 以圓柱連接兩個三維座標
  const direction = new THREE.Vector3().subVectors(end, start); // 計算圓柱的方向與長度
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 6), material); // 建立六角截面的圓柱連桿
  rod.position.copy(start).add(end).multiplyScalar(0.5); // 將連桿放在起點與終點的中間
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()); // 將圓柱旋轉至連接方向
  rod.castShadow = true; // 讓連桿產生陰影
  parent.add(rod); // 將連桿加入指定人物群組
  return rod; // 回傳圓柱以供後續控制
} // 結束圓柱連桿函式
function makeCapsule(radius, totalLength, material) { // 以圓柱與球端點組合膠囊形狀
  const capsule = new THREE.Group(); // 建立膠囊零件群組
  const cylinderLength = Math.max(0.01, totalLength - radius * 2); // 計算膠囊中段圓柱的長度
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, cylinderLength, 8), material); // 建立低多邊形膠囊中段
  const upperCap = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), material); // 建立膠囊上端半球
  const lowerCap = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), material); // 建立膠囊下端半球
  upperCap.position.y = cylinderLength / 2; // 將上端半球接在圓柱上緣
  lowerCap.position.y = -cylinderLength / 2; // 將下端半球接在圓柱下緣
  for (const part of [cylinder, upperCap, lowerCap]) { // 統一設定膠囊零件的陰影
    part.castShadow = true; // 讓膠囊零件產生柔和陰影
    capsule.add(part); // 將零件加入膠囊群組
  } // 結束膠囊零件配置
  return capsule; // 回傳可移動的膠囊群組
} // 結束膠囊建立函式
function addCharacterLimb(person, x, y, upperLength, lowerLength, radius, material, kind, side) { // 建立有肩肘或髖膝關節的膠囊四肢
  const upperJoint = new THREE.Group(); // 建立肩部或髖部旋轉關節
  upperJoint.position.set(x, y, 0); // 將第一個關節固定在軀幹旁
  const pivotJoint = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.18, 8, 6), material); // 建立肩部或髖部關節球
  upperJoint.add(pivotJoint); // 將關節球加入第一段四肢
  const upperSegment = makeCapsule(radius, upperLength, material); // 建立上臂或大腿膠囊
  upperSegment.position.y = -upperLength / 2; // 將上段膠囊置於關節下方
  upperJoint.add(upperSegment); // 將上段膠囊加入第一關節
  const lowerJoint = new THREE.Group(); // 建立肘部或膝部旋轉關節
  lowerJoint.position.y = -upperLength; // 將第二個關節放在上段末端
  const elbowOrKnee = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.12, 8, 6), material); // 建立肘部或膝部關節球
  lowerJoint.add(elbowOrKnee); // 將關節球加入第二段四肢
  const lowerSegment = makeCapsule(radius * 0.9, lowerLength, material); // 建立前臂或小腿膠囊
  lowerSegment.position.y = -lowerLength / 2; // 將下段膠囊置於第二關節下方
  lowerJoint.add(lowerSegment); // 將下段膠囊加入第二關節
  const endJoint = new THREE.Group(); // 建立手腕或腳踝關節
  endJoint.position.y = -lowerLength; // 將末端關節放在下段末端
  const wristOrAnkle = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.82, 8, 6), material); // 建立手腕或腳踝關節球
  endJoint.add(wristOrAnkle); // 將末端關節球加入手腕或腳踝
  const extremity = makeCapsule(kind === "arm" ? 0.045 : 0.055, kind === "arm" ? 0.13 : 0.2, material); // 建立手掌或腳掌膠囊
  extremity.position.set(0, -0.035, kind === "leg" ? 0.055 : 0); // 將手掌或腳掌接在末端關節
  if (kind === "leg") extremity.rotation.z = Math.PI / 2; // 將腳掌膠囊轉為朝前的鞋子形狀
  endJoint.add(extremity); // 將末端膠囊加入關節群組
  lowerJoint.add(endJoint); // 將手腕或腳踝連接至下段四肢
  upperJoint.add(lowerJoint); // 將肘部或膝部連接至上段四肢
  person.add(upperJoint); // 將完整四肢骨架加入人物
  return { upper: upperJoint, lower: lowerJoint, end: endJoint, kind: kind, side: side }; // 回傳各段關節以供動畫控制
} // 結束四肢骨架建立函式
function addMovingPerson(isCyclist, laneZ, phase, speed, options) { // 建立外觀可設定的行人或腳踏車騎士
  const person = new THREE.Group(); // 建立人物根群組
  const config = options || {}; // 取得人物外觀設定
  const shirtColor = config.shirtColor !== undefined ? config.shirtColor : 0x497daf; // 讀取上衣顏色或使用預設藍色
  const hairColor = config.hairColor !== undefined ? config.hairColor : 0x503329; // 讀取頭髮顏色或使用預設棕色
  const clothes = new THREE.MeshStandardMaterial({ color: shirtColor, flatShading: true, roughness: 0.8 }); // 建立可自訂顏色的上衣材質
  const hairMaterial = new THREE.MeshStandardMaterial({ color: hairColor, flatShading: true, roughness: 0.9 }); // 建立可自訂顏色的頭髮材質
  const skin = new THREE.MeshStandardMaterial({ color: 0xf1bd91, flatShading: true, roughness: 0.85 }); // 設定人物膚色
  const trousers = new THREE.MeshStandardMaterial({ color: 0x38434b, flatShading: true, roughness: 0.78 }); // 設定褲子與鞋子材質
  const torso = makeCapsule(0.14, 0.6, clothes); // 以膠囊製作上身並維持頭身 1:1.5 比例
  torso.position.y = isCyclist ? 1.02 : 1.05; // 將騎士或行人的軀幹放在適當高度
  person.add(torso); // 將膠囊軀幹加入人物
  const neck = makeCapsule(0.055, 0.13, skin); // 以短膠囊連接頭部與軀幹
  neck.position.y = 1.37; // 將脖子放在軀幹上方
  person.add(neck); // 將脖子加入人物
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), skin); // 使用球體建立人物頭部
  head.position.y = 1.58; // 將頭部放在軀幹上方
  head.castShadow = true; // 讓頭部投下柔和陰影
  person.add(head); // 將球形頭部加入人物
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.207, 10, 7, 0, Math.PI * 2, 0, 0.95), hairMaterial); // 用球面頂部製作可自訂顏色的頭髮
  hair.position.y = 1.59; // 將頭髮覆蓋在頭頂
  hair.castShadow = true; // 讓頭髮投下細緻陰影
  person.add(hair); // 將頭髮加入人物
  if (config.wearsHat) { // 依設定決定是否戴帽子
    const hatMaterial = new THREE.MeshStandardMaterial({ color: isCyclist ? 0x3c596f : 0xf2c75c, flatShading: true, roughness: 0.75 }); // 建立帽子或騎乘安全帽材質
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.055, 10), hatMaterial); // 建立帽簷或安全帽下緣
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), hatMaterial); // 建立圓頂帽身
    brim.position.y = 1.79; // 將帽簷放在頭頂
    crown.position.y = 1.8; // 將帽冠疊在帽簷上
    brim.castShadow = true; // 讓帽簷投下陰影
    crown.castShadow = true; // 讓帽冠投下陰影
    person.add(brim, crown); // 將帽簷與帽冠加入人物
  } // 結束帽子設定
  if (config.hasBackpack) { // 依設定決定是否背背包
    const packMaterial = new THREE.MeshStandardMaterial({ color: 0x4f7258, flatShading: true, roughness: 0.85 }); // 建立背包材質
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.36, 0.2), packMaterial); // 使用方塊建立小型背包
    backpack.position.set(-0.16, 1.04, -0.16); // 將背包放在人物背後
    backpack.castShadow = true; // 讓背包投下陰影
    person.add(backpack); // 將背包加入人物
    for (const strapX of [-0.1, 0.1]) { // 在背包兩側配置肩帶
      const strap = makeCapsule(0.025, 0.38, packMaterial); // 以細膠囊製作背包肩帶
      strap.position.set(strapX, 1.04, 0.02); // 將肩帶沿人物肩膀固定
      person.add(strap); // 將肩帶加入人物
    } // 結束背包肩帶配置
  } // 結束背包設定
  const limbs = []; // 保存手腳骨架以便逐關節更新動畫
  for (const side of [-1, 1]) { // 分別建立人物左右手臂與雙腿
    limbs.push(addCharacterLimb(person, side * 0.105, 0.79, isCyclist ? 0.22 : 0.34, isCyclist ? 0.2 : 0.34, 0.075, trousers, "leg", side)); // 建立帶髖膝踝關節的膠囊腿
    limbs.push(addCharacterLimb(person, side * 0.2, 1.29, 0.28, 0.28, 0.06, clothes, "arm", side)); // 建立帶肩肘腕關節的膠囊手臂
  } // 結束人物四肢建立
  person.userData.limbs = limbs; // 保存可前後擺動的四肢骨架
  if (isCyclist) addBicycle(person, trousers); // 為騎士加入自行車並保留可動關節手腳
  if (config.hasPet) addPet(person); // 依設定決定是否加入同行寵物
  islandScene.add(person); // 將人物加入場景
  if (config.isPlayer) { // 玩家角色不加入固定路線的人物清單
    playerCharacter = person; // 保存玩家角色供點擊移動與外觀更新
    return person; // 完成玩家角色建立並回傳角色群組
  } // 結束玩家角色判斷
  const route = [new THREE.Vector3(-19, islandTop, laneZ), new THREE.Vector3(-16, islandTop, laneZ), new THREE.Vector3(-12, islandTop, laneZ), new THREE.Vector3(-8, islandTop, laneZ), new THREE.Vector3(-4, islandTop, laneZ), new THREE.Vector3(0, islandTop, laneZ), new THREE.Vector3(4, islandTop, laneZ), new THREE.Vector3(8, islandTop, laneZ), new THREE.Vector3(12, islandTop, laneZ), new THREE.Vector3(16, islandTop, laneZ), new THREE.Vector3(19, islandTop, laneZ)]; // 設定穿越五座平台與橋面的行人路線
  const segmentLengths = []; // 保存每一段路點之間的距離
  let totalLength = 0; // 累計整條路線長度
  for (let index = 0; index < route.length - 1; index += 1) { // 計算路線各段長度
    const length = route[index].distanceTo(route[index + 1]); // 計算相鄰路點之間的直線距離
    segmentLengths.push(length); // 保存目前路段長度
    totalLength += length; // 累計路線總長度
  } // 結束路線長度計算
  movingPeople.push({ person: person, route: route, segmentLengths: segmentLengths, totalLength: totalLength, phase: phase, speed: speed, cyclist: isCyclist }); // 保存人物、路點與動畫參數
} // 結束人物與路線建立函式
function addPet(person) { // 建立與人物同行並可擺動四肢的低多邊形寵物
  const pet = new THREE.Group(); // 建立寵物根群組
  pet.position.set(-0.45, 0, 0.68); // 將寵物放在主人身旁稍後方
  const fur = new THREE.MeshStandardMaterial({ color: 0xb77b50, flatShading: true, roughness: 0.9 }); // 設定寵物毛色
  const body = makeCapsule(0.11, 0.5, fur); // 以膠囊製作寵物身體
  body.position.set(0, 0.42, 0); // 將寵物身體抬離地面
  body.rotation.z = Math.PI / 2; // 將身體膠囊轉為水平
  pet.add(body); // 將身體加入寵物
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 7), fur); // 用球體製作寵物頭部
  head.position.set(0.24, 0.49, 0); // 將頭部放在身體前端
  head.castShadow = true; // 讓寵物頭部投下陰影
  pet.add(head); // 將頭部加入寵物
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe2c7a6, flatShading: true })); // 建立淺色口鼻
  muzzle.position.set(0.36, 0.45, 0.015); // 將口鼻放在寵物臉前方
  pet.add(muzzle); // 將口鼻加入寵物
  for (const earSide of [-1, 1]) { // 在頭頂兩側建立耳朵
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), fur); // 建立低多邊形耳朵
    ear.scale.set(0.75, 1.35, 0.65); // 將耳朵拉長成垂耳形狀
    ear.position.set(0.18, 0.62, earSide * 0.09); // 將耳朵放在寵物頭頂
    pet.add(ear); // 將耳朵加入寵物
  } // 結束耳朵配置
  const petLegs = []; // 保存寵物四條腿的旋轉群組
  for (const legX of [-0.16, 0.16]) { // 分別配置前後腿
    for (const legZ of [-0.075, 0.075]) { // 分別配置身體兩側的腿
      const leg = new THREE.Group(); // 建立寵物腿部關節群組
      leg.position.set(legX, 0.31, legZ); // 將腿部關節固定在身體下方
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), fur); // 建立寵物腿部關節球
      const segment = makeCapsule(0.045, 0.25, fur); // 以膠囊製作寵物腿
      segment.position.y = -0.12; // 將腿膠囊放在關節下方
      leg.add(joint, segment); // 將關節與膠囊腿加入群組
      pet.add(leg); // 將腿部群組加入寵物
      petLegs.push(leg); // 保存腿部供走路動畫使用
    } // 結束寵物左右腿配置
  } // 結束寵物前後腿配置
  person.add(pet); // 將寵物放入人物群組以跟隨主人移動
  const leash = new THREE.MeshStandardMaterial({ color: 0x594a40, roughness: 0.85 }); // 設定牽繩材質
  makeRod(person, new THREE.Vector3(0.18, 1.12, 0.04), new THREE.Vector3(-0.2, 0.55, 0.68), 0.012, leash); // 用細圓柱牽繩連接主人與寵物
  person.userData.petLegs = petLegs; // 保存寵物腿部以便同步行走
} // 結束寵物建立函式
function addBicycle(person, frameMaterial) { // 建立簡化自行車與旋轉車輪
  const wheels = []; // 保存可旋轉的自行車輪
  for (const wheelX of [-0.48, 0.48]) { // 在車架前後兩端安裝車輪
    const wheel = new THREE.Group(); // 建立可旋轉的車輪群組
    wheel.position.set(wheelX, 0.36, 0); // 將車輪安裝在車架下方
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 12), frameMaterial); // 建立低多邊形輪胎
    tire.castShadow = true; // 讓輪胎投下陰影
    wheel.add(tire); // 將輪胎加入可旋轉群組
    makeRod(wheel, new THREE.Vector3(-0.27, 0, 0), new THREE.Vector3(0.27, 0, 0), 0.012, frameMaterial); // 加入水平車輪輻條
    makeRod(wheel, new THREE.Vector3(0, -0.27, 0), new THREE.Vector3(0, 0.27, 0), 0.012, frameMaterial); // 加入垂直車輪輻條
    person.add(wheel); // 將車輪群組加入人物
    wheels.push(wheel); // 保存車輪供動畫旋轉
  } // 結束車輪配置
  const rear = new THREE.Vector3(-0.48, 0.36, 0); // 設定後輪軸心位置
  const front = new THREE.Vector3(0.48, 0.36, 0); // 設定前輪軸心位置
  const crank = new THREE.Vector3(0, 0.48, 0); // 設定腳踏板軸心位置
  const seat = new THREE.Vector3(-0.12, 0.83, 0); // 設定坐墊高度位置
  const handle = new THREE.Vector3(0.38, 0.82, 0); // 設定手把高度位置
  makeRod(person, rear, crank, 0.035, frameMaterial); // 建立後輪至腳踏軸的車架
  makeRod(person, crank, front, 0.035, frameMaterial); // 建立腳踏軸至前輪的車架
  makeRod(person, rear, seat, 0.035, frameMaterial); // 建立後輪至坐墊的車架
  makeRod(person, seat, crank, 0.035, frameMaterial); // 建立坐墊下方車架
  makeRod(person, seat, handle, 0.035, frameMaterial); // 建立坐墊至手把的車架
  makeRod(person, handle, front, 0.035, frameMaterial); // 建立前叉
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.18), frameMaterial); // 建立自行車坐墊
  saddle.position.copy(seat); // 將坐墊放在車架上
  person.add(saddle); // 將坐墊加入人物群組
  makeRod(person, handle, new THREE.Vector3(0.43, 0.83, 0), 0.035, frameMaterial); // 建立自行車手把
  person.userData.wheels = wheels; // 保存車輪供動畫旋轉
} // 結束自行車建立函式
function initializePlayerControls() { // 初始化玩家設定表單與可操作角色
  const form = document.getElementById("player-form"); // 取得玩家角色設定表單
  if (!form) return; // 略過不存在設定面板的頁面
  form.addEventListener("submit", (event) => { // 接收玩家送出的角色設定
    event.preventDefault(); // 避免表單提交導致頁面重新載入
    applyPlayerSettings(); // 依表單內容建立或更新玩家角色
  }); // 結束表單提交事件
  applyPlayerSettings(); // 使用預設表單值建立初始玩家角色
} // 結束玩家控制初始化函式
function applyPlayerSettings() { // 依目前表單設定建立玩家角色
  const nicknameInput = document.getElementById("player-nickname"); // 取得玩家暱稱欄位
  const currentPosition = playerCharacter ? playerCharacter.position.clone() : new THREE.Vector3(0, islandTop, 0); // 保留目前角色位置或使用平台中央
  const currentDestination = playerDestination ? playerDestination.clone() : null; // 保留玩家目前的移動目的地
  const wasMoving = playerPathIndex < playerPath.length; // 記錄套用外觀前玩家是否正在移動
  if (playerCharacter) { // 更新既有玩家角色時清理舊模型
    islandScene.remove(playerCharacter); // 從場景移除舊玩家角色
    disposeCharacter(playerCharacter); // 釋放舊角色的幾何與材質資源
  } // 結束舊角色清理
  playerNicknameSprite = null; // 清除舊暱稱標籤參照
  const settings = { // 收集可自訂的人物外觀選項
    shirtColor: parseInt(document.getElementById("player-shirt-color").value.slice(1), 16), // 讀取上衣顏色選擇
    hairColor: parseInt(document.getElementById("player-hair-color").value.slice(1), 16), // 讀取頭髮顏色選擇
    wearsHat: document.getElementById("player-wears-hat").checked, // 讀取是否戴帽子的選擇
    hasBackpack: document.getElementById("player-has-backpack").checked, // 讀取是否背背包的選擇
    hasPet: document.getElementById("player-has-pet").checked, // 讀取是否帶寵物的選擇
    isPlayer: true // 標記此人物為玩家控制角色
  }; // 結束外觀選項收集
  playerCharacter = addMovingPerson(false, 0, 0, 0, settings); // 建立套用自訂外觀的玩家角色
  playerCharacter.position.copy(currentPosition); // 將新角色放回原本所在位置
  playerCharacter.userData.nickname = nicknameInput.value.trim() || "玩家"; // 儲存有內容的暱稱或使用預設名稱
  updatePlayerNickname(playerCharacter.userData.nickname); // 在角色頭頂顯示玩家暱稱
  if (wasMoving && currentDestination) setPlayerDestination(currentDestination); // 套用外觀後繼續前往原目的地
  else { // 玩家沒有移動時清除舊路線
    playerPath = []; // 清除先前的移動路點
    playerPathIndex = 0; // 重設路點索引
    playerDestination = currentPosition.clone(); // 將目前位置設為目的地
  } // 結束移動狀態還原
  const status = document.getElementById("player-status"); // 取得面板狀態訊息
  if (status) status.textContent = "角色設定已套用；點擊白色集章標籤前往景點，或點擊平台移動。"; // 回報角色設定結果與移動方式
} // 結束玩家設定套用函式
function disposeCharacter(character) { // 釋放重建角色時不再使用的 WebGL 資源
  const geometries = new Set(); // 收集角色使用的幾何物件
  const materials = new Set(); // 收集角色使用的材質物件
  character.traverse((object) => { // 遍歷角色與所有配件
    if (object.geometry) geometries.add(object.geometry); // 收集模型幾何
    if (Array.isArray(object.material)) object.material.forEach((material) => materials.add(material)); // 收集多材質模型的材質
    else if (object.material) materials.add(object.material); // 收集單一材質模型的材質
  }); // 結束角色資源收集
  geometries.forEach((geometry) => geometry.dispose()); // 釋放角色所有幾何緩衝
  materials.forEach((material) => { if (material.map) material.map.dispose(); material.dispose(); }); // 釋放材質貼圖與材質
} // 結束角色資源釋放函式
function updatePlayerNickname(nickname) { // 建立並更新玩家頭頂暱稱標籤
  const labelCanvas = document.createElement("canvas"); // 建立暱稱貼圖用的離屏畫布
  labelCanvas.width = 256; // 設定暱稱貼圖寬度
  labelCanvas.height = 64; // 設定暱稱貼圖高度
  const context = labelCanvas.getContext("2d"); // 取得 2D 繪圖環境
  context.fillStyle = "rgba(25, 45, 50, 0.72)"; // 設定標籤底色
  context.fillRect(8, 8, 240, 48); // 繪製暱稱圓角卡片的底層方塊
  context.font = "bold 28px sans-serif"; // 設定易讀的暱稱字體
  context.textAlign = "center"; // 將暱稱置中
  context.textBaseline = "middle"; // 將文字垂直置中
  context.fillStyle = "#ffffff"; // 設定暱稱文字為白色
  context.fillText(nickname, 128, 33, 224); // 將玩家暱稱繪製到貼圖
  const texture = new THREE.CanvasTexture(labelCanvas); // 將暱稱畫布轉為 Three.js 貼圖
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }); // 建立永遠面向攝影機的標籤材質
  playerNicknameSprite = new THREE.Sprite(material); // 建立玩家暱稱精靈
  playerNicknameSprite.position.set(0, 2.08, 0); // 將暱稱標籤放在角色頭頂
  playerNicknameSprite.scale.set(1.35, 0.34, 1); // 設定暱稱標籤在場景中的大小
  playerNicknameSprite.renderOrder = 10; // 讓暱稱標籤優先繪製
  playerCharacter.add(playerNicknameSprite); // 將暱稱標籤固定在玩家角色上
} // 結束玩家暱稱更新函式
function updateStampProgress() { // 更新左上角的集章進度與完成提示
  const collectedCount = stampLocations.filter((stamp) => stamp.collected).length; // 計算目前已收集的集章數量
  const progressText = document.getElementById("stamp-progress-text"); // 取得集章數量文字
  const progressBar = document.getElementById("stamp-progress-bar"); // 取得集章進度條
  const completeMessage = document.getElementById("stamp-complete"); // 取得全部完成提示
  if (progressText) progressText.textContent = `${collectedCount} / ${stampLocations.length}`; // 更新已集章數量
  if (progressBar) progressBar.value = collectedCount; // 更新進度條長度
  if (completeMessage) completeMessage.hidden = collectedCount !== stampLocations.length; // 全部集滿時顯示完成訊息
} // 結束集章進度更新函式
function getStampOverlayData() { // 計算 p5.js 繪製集章標籤所需的螢幕座標
  if (!islandCamera) return []; // 攝影機建立前回傳空標籤清單
  return stampLocations.map((stamp) => { // 將每個地點轉換為畫布座標
    const labelPosition = stamp.position.clone().add(new THREE.Vector3(0, 1.28, 0)); // 將標籤放在集章圓圈上方
    const projected = labelPosition.project(islandCamera); // 以透視攝影機投影地點標籤
    const x = (projected.x + 1) * window.innerWidth / 2; // 換算成 p5.js 畫布水平座標
    const y = (1 - projected.y) * window.innerHeight / 2; // 換算成 p5.js 畫布垂直座標
    const width = Math.max(112, (stamp.name.length + 5) * 15 + 24); // 預估白色膠囊標籤寬度
    return { id: stamp.id, name: stamp.name, x: x, y: y, width: width, collected: stamp.collected, visible: projected.z >= -1 && projected.z <= 1 && x > -width && x < window.innerWidth + width && y > -32 && y < window.innerHeight + 32 }; // 回傳標籤繪製與點擊資訊
  }); // 結束標籤投影
} // 結束標籤螢幕座標計算函式
function showStampDescription(stamp, collected) { // 在畫面下方顯示景點說明
  const description = document.getElementById("stamp-description"); // 取得景點說明面板
  if (description) description.textContent = `${collected ? "已集章" : "前往景點"}｜${stamp.name}：${stamp.description}`; // 顯示地點名稱與介紹
} // 結束景點說明更新函式
function collectStampIfNearby() { // 玩家走進集章圓圈時完成集章
  stampLocations.forEach((stamp) => { // 檢查玩家與每個集章點的距離
    if (stamp.collected) return; // 略過已完成的地點
    const distance = Math.hypot(playerCharacter.position.x - stamp.position.x, playerCharacter.position.z - stamp.position.z); // 計算玩家與圓圈中心的平面距離
    if (distance > 0.66) return; // 尚未走進橘色圓圈時保持未完成
    stamp.collected = true; // 標記此地點已完成集章
    stamp.marker.material.color.setHex(0x48b96b); // 將地上的橘色圓圈改為綠色
    updateStampProgress(); // 更新左上角集章數量與進度條
    showStampDescription(stamp, true); // 在畫面下方顯示已集章地點的說明
    if (stampLocations.every((location) => location.collected)) { // 檢查五個地點是否全部完成
      const description = document.getElementById("stamp-description"); // 取得畫面下方說明面板
      if (description) description.textContent = "恭喜完成水上地圖探索！五個集章點都已收集完成。"; // 顯示全部完成訊息
      setPlayerStatus("集章完成！所有五個景點都已收集。"); // 在玩家面板顯示完成狀態
    } // 結束全部集章完成判斷
  }); // 結束集章距離檢查
} // 結束集章碰觸判定函式
function getIslandIndex(x) { // 依水平位置判斷玩家所在平台
  return THREE.MathUtils.clamp(Math.round((x + 16) / 8), 0, 4); // 將玩家位置映射至五座平台索引
} // 結束平台索引計算函式
function hasWalkableGround(x, z) { // 判斷座標是否落在平台或橋面的安全範圍
  return walkableRegions.some((region) => x >= region.minX && x <= region.maxX && z >= region.minZ && z <= region.maxZ); // 只允許玩家中心留在平台與橋面
} // 結束可行走地面判斷函式
function isPlayerPositionFree(x, z) { // 判斷指定座標是否有地面且沒有障礙碰撞
  if (!hasWalkableGround(x, z)) return false; // 禁止玩家走出平台或橋面
  return !obstacleColliders.some((obstacle) => Math.hypot(x - obstacle.x, z - obstacle.z) < obstacle.radius + playerRadius); // 避免角色與樹木、長椅或路燈重疊
} // 結束玩家位置有效性判斷函式
function movePlayerByDelta(deltaX, deltaZ) { // 移動玩家並沿著障礙邊緣滑動
  const startX = playerCharacter.position.x; // 保存移動前的水平座標
  const startZ = playerCharacter.position.z; // 保存移動前的深度座標
  const distance = Math.hypot(deltaX, deltaZ); // 計算本次移動距離
  const steps = Math.max(1, Math.ceil(distance / 0.08)); // 將移動切成小步避免穿過障礙
  for (let stepIndex = 0; stepIndex < steps; stepIndex += 1) { // 逐小步套用移動與碰撞
    const currentX = playerCharacter.position.x; // 取得小步開始時的水平位置
    const currentZ = playerCharacter.position.z; // 取得小步開始時的深度位置
    let stepX = deltaX / steps; // 計算本小步水平位移
    let stepZ = deltaZ / steps; // 計算本小步深度位移
    let candidateX = currentX + stepX; // 預測小步完成後的水平位置
    let candidateZ = currentZ + stepZ; // 預測小步完成後的深度位置
    for (let pass = 0; pass < 2; pass += 1) { // 逐次將移動向量投影到障礙切線
      const obstacle = obstacleColliders.find((item) => Math.hypot(candidateX - item.x, candidateZ - item.z) < item.radius + playerRadius); // 找出預計碰撞的第一個障礙
      if (!obstacle) break; // 沒有碰撞時停止障礙滑動修正
      let normalX = currentX - obstacle.x; // 計算障礙至角色中心的水平法向量
      let normalZ = currentZ - obstacle.z; // 計算障礙至角色中心的深度法向量
      let normalLength = Math.hypot(normalX, normalZ); // 計算法向量長度
      if (normalLength < 0.001) { normalX = -stepX; normalZ = -stepZ; normalLength = Math.max(0.001, Math.hypot(normalX, normalZ)); } // 避免角色中心與碰撞圓心重合
      normalX /= normalLength; // 正規化水平法向量
      normalZ /= normalLength; // 正規化深度法向量
      const inward = stepX * normalX + stepZ * normalZ; // 計算移動向量朝向障礙的分量
      if (inward < 0) { stepX -= inward * normalX; stepZ -= inward * normalZ; } // 移除朝向障礙的分量以沿邊滑動
      candidateX = currentX + stepX; // 依修正後向量更新水平候選位置
      candidateZ = currentZ + stepZ; // 依修正後向量更新深度候選位置
      const candidateDistance = Math.hypot(candidateX - obstacle.x, candidateZ - obstacle.z); // 計算修正後與障礙圓心的距離
      if (candidateDistance < obstacle.radius + playerRadius && candidateDistance > 0.001) { // 避免小步修正後仍進入障礙
        const scale = (obstacle.radius + playerRadius + 0.001) / candidateDistance; // 計算推回安全邊界所需倍率
        candidateX = obstacle.x + (candidateX - obstacle.x) * scale; // 將候選水平位置推回碰撞圓外
        candidateZ = obstacle.z + (candidateZ - obstacle.z) * scale; // 將候選深度位置推回碰撞圓外
      } // 結束碰撞邊界修正
    } // 結束障礙切線投影
    if (isPlayerPositionFree(candidateX, candidateZ)) { // 預計位置同時在地面上且沒有障礙
      playerCharacter.position.x = candidateX; // 套用水平移動
      playerCharacter.position.z = candidateZ; // 套用深度移動
    } else { // 被平台邊界擋住時只沿仍可行走的軸移動
      if (isPlayerPositionFree(candidateX, currentZ)) playerCharacter.position.x = candidateX; // 沿平台邊緣嘗試水平滑動
      if (isPlayerPositionFree(playerCharacter.position.x, candidateZ)) playerCharacter.position.z = candidateZ; // 沿平台邊緣嘗試深度滑動
    } // 結束平台邊界滑動
  } // 結束小步碰撞移動
  return { x: playerCharacter.position.x - startX, z: playerCharacter.position.z - startZ }; // 回傳碰撞修正後的實際位移
} // 結束碰撞移動函式
function setPlayerDestination(destination) { // 建立玩家前往點擊位置的連續路線
  playerDestination = destination.clone(); // 記錄玩家最新目的地
  playerPath = []; // 清除先前未走完的路線
  playerPathIndex = 0; // 從新路線的第一個路點開始
  let currentIsland = getIslandIndex(playerCharacter.position.x); // 判斷玩家目前所在的平台
  const destinationIsland = getIslandIndex(destination.x); // 判斷目的地所在的平台
  while (currentIsland < destinationIsland) { // 需要往右跨平台時依序經過橋面
    const bridgeX = (islandCenters[currentIsland] + islandCenters[currentIsland + 1]) / 2; // 計算下一座連接橋的中心位置
    playerPath.push(new THREE.Vector3(bridgeX - 0.35, islandTop, 0), new THREE.Vector3(bridgeX + 0.35, islandTop, 0)); // 沿橋面前往右側相鄰平台
    currentIsland += 1; // 更新預計抵達的平台
  } // 結束往右跨平台路徑
  while (currentIsland > destinationIsland) { // 需要往左跨平台時依序經過橋面
    const bridgeX = (islandCenters[currentIsland] + islandCenters[currentIsland - 1]) / 2; // 計算前一座連接橋的中心位置
    playerPath.push(new THREE.Vector3(bridgeX + 0.35, islandTop, 0), new THREE.Vector3(bridgeX - 0.35, islandTop, 0)); // 沿橋面前往左側相鄰平台
    currentIsland -= 1; // 更新預計抵達的平台
  } // 結束往左跨平台路徑
  playerPath.push(destination.clone()); // 將點擊位置設為路線最後一個路點
} // 結束玩家目的地路徑建立函式
function movePlayerToPointer(event) { // 將滑鼠點擊位置轉換為玩家目的地
  if (!playerCharacter) return; // 尚未建立玩家角色時不處理移動
  const selectedLabel = getStampOverlayData().find((label) => label.visible && Math.abs(event.clientX - label.x) <= label.width / 2 && Math.abs(event.clientY - label.y) <= 18); // 判斷點擊是否落在集章標籤上
  if (selectedLabel) { // 點擊白色標籤時前往對應景點
    const stamp = stampLocations.find((location) => location.id === selectedLabel.id); // 取得標籤所屬的集章地點
    setPlayerDestination(stamp.position); // 將集章圓圈設為玩家目的地
    showStampDescription(stamp, stamp.collected); // 在畫面下方顯示此地點的介紹
    setPlayerStatus(`正在前往集章點 ${stamp.id}：${stamp.name}`); // 顯示目前前往的景點
    return; // 不再將標籤點擊當成一般地面目的地
  } // 結束集章標籤點擊處理
  const pointer = new THREE.Vector2(event.clientX / window.innerWidth * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1); // 將螢幕座標換算成攝影機標準座標
  const raycaster = new THREE.Raycaster(); // 建立場景射線以找到滑鼠所指位置
  raycaster.setFromCamera(pointer, islandCamera); // 從攝影機穿過滑鼠位置發射射線
  const intersections = raycaster.intersectObjects(walkableSurfaces, false); // 只檢查平台草地與橋面
  const surfaceHit = intersections.find((hit) => hit.face && hit.face.normal.y > 0.5); // 只接受可行走表面的上方
  if (!surfaceHit) { // 點擊水面或場景外時提示有效區域
    const status = document.getElementById("player-status"); // 取得面板狀態訊息
    if (status) status.textContent = "請點擊草地平台或橋面，角色才能前往該處。"; // 顯示不可行走區域提示
    return; // 不將水面設為移動目的地
  } // 結束無效目的地處理
  const destination = new THREE.Vector3(surfaceHit.point.x, islandTop, surfaceHit.point.z); // 將命中座標對齊平台表面
  if (!isPlayerPositionFree(destination.x, destination.z)) { // 點擊在障礙物或平台安全邊界外時不設定目的地
    const status = document.getElementById("player-status"); // 取得面板狀態訊息
    if (status) status.textContent = "該位置被設施阻擋，請選擇附近的空地。"; // 提示玩家選擇可以抵達的位置
    return; // 避免建立無法抵達的目的地
  } // 結束無效目的地處理
  setPlayerDestination(destination); // 設定玩家移動路線
  const status = document.getElementById("player-status"); // 取得面板狀態訊息
  if (status) status.textContent = "角色正在前往指定位置。"; // 提示玩家角色已開始移動
} // 結束滑鼠點擊移動函式
function updatePlayerCharacter(elapsedSeconds, movementInput) { // 逐影格移動玩家並更新步行動畫
  if (!playerCharacter) return; // 尚未建立玩家角色時略過更新
  const deltaTime = Math.min(elapsedSeconds, 0.05); // 限制單影格時間避免人物瞬間跳動
  let isMoving = false; // 記錄玩家是否在本影格實際移動
  if (movementInput) { // 有方向鍵輸入時以攝影機視角控制玩家
    if (playerPath.length > 0) setPlayerStatus("方向鍵控制中。"); // 方向鍵接管移動時更新狀態
    playerPath = []; // 清除完成的移動路點
    playerPathIndex = 0; // 重設下一條路線的索引
    playerDestination = null; // 清除先前點擊的目的地
    const deltaX = (movementInput.x * Math.cos(cameraAzimuth) - movementInput.y * Math.sin(cameraAzimuth)) * 2.5 * deltaTime; // 依攝影機方位換算左右與前後輸入
    const deltaZ = (-movementInput.x * Math.sin(cameraAzimuth) - movementInput.y * Math.cos(cameraAzimuth)) * 2.5 * deltaTime; // 將斜視畫面方向換算為世界深度位移
    const actualMovement = movePlayerByDelta(deltaX, deltaZ); // 使用共用碰撞移動處理方向鍵操作
    isMoving = Math.hypot(actualMovement.x, actualMovement.z) > 0.001; // 只在角色實際位移時播放步行動畫
    if (isMoving) playerCharacter.rotation.y = Math.atan2(-actualMovement.z, actualMovement.x); // 讓角色面向碰撞修正後的移動方向
  } else { // 沒有方向鍵輸入時沿點擊路線前進
    let remainingMovement = 2.5 * deltaTime; // 計算本影格可移動距離
    while (remainingMovement > 0 && playerPathIndex < playerPath.length) { // 沿路點消耗本影格可移動距離
      const target = playerPath[playerPathIndex]; // 取得目前目的路點
      const deltaX = target.x - playerCharacter.position.x; // 計算路點的水平差距
      const deltaZ = target.z - playerCharacter.position.z; // 計算路點的深度差距
      const distance = Math.hypot(deltaX, deltaZ); // 計算人物到路點的平面距離
      if (distance < 0.025) { // 抵達目前路點時前往下一個路點
        playerPathIndex += 1; // 前進至路線下一個路點
        continue; // 繼續使用剩餘移動量
      } // 結束目前路點抵達判斷
      const step = Math.min(remainingMovement, distance); // 計算本影格實際移動距離
      const actualMovement = movePlayerByDelta(deltaX / distance * step, deltaZ / distance * step); // 沿路線移動並處理平台邊界與障礙
      const actualDistance = Math.hypot(actualMovement.x, actualMovement.z); // 計算碰撞修正後的實際位移
      if (actualDistance > 0.001) { // 有移動時更新人物朝向與步行狀態
        playerCharacter.rotation.y = Math.atan2(-actualMovement.z, actualMovement.x); // 讓人物面向實際移動方向
        isMoving = true; // 播放手腳擺動動畫
      } // 結束玩家實際移動判斷
      remainingMovement -= step; // 扣除本次嘗試使用的移動量
      if (Math.hypot(target.x - playerCharacter.position.x, target.z - playerCharacter.position.z) < 0.025) playerPathIndex += 1; // 抵達路點時前進至下一個路點
      if (actualDistance < 0.001) break; // 完全受阻時等待下一影格，避免無效迴圈
    } // 結束本影格路線移動
  } // 結束鍵盤與點擊路線選擇
  if (!movementInput && playerPathIndex >= playerPath.length && playerPath.length > 0) { // 抵達終點後清除已完成的路線
    playerPath = []; // 清除完成的移動路點
    playerPathIndex = 0; // 重設下一條路線的索引
    playerDestination = null; // 清除已抵達的目的地
    setPlayerStatus("玩家角色已抵達目的地。"); // 顯示玩家角色已完成移動
  } // 結束完成路線清理
  playerCharacter.userData.limbs.forEach((limb) => { // 更新玩家的手腳關節動畫
    const phase = islandClock * 7 + (limb.side > 0 ? Math.PI : 0); // 讓左右手腳交錯擺動
    const swing = isMoving ? Math.sin(phase) : 0; // 靜止時停止手腳擺動
    limb.upper.rotation.z = limb.kind === "leg" ? swing * 0.48 : -swing * 0.42; // 讓大腿與手臂前後擺動
    limb.lower.rotation.z = limb.kind === "leg" ? Math.max(0, -swing) * 0.5 : swing * 0.16; // 同步彎曲膝關節與手肘
  }); // 結束玩家四肢動畫
  if (playerCharacter.userData.petLegs) { // 玩家有寵物時同步更新寵物步伐
    playerCharacter.userData.petLegs.forEach((leg, index) => { leg.rotation.z = isMoving ? Math.sin(islandClock * 9 + (index % 2) * Math.PI) * 0.28 : 0; }); // 讓寵物在移動時交替擺腿
  } // 結束玩家寵物動畫
  collectStampIfNearby(); // 玩家接近地面集章圓圈時完成集章
} // 結束玩家角色更新函式
function setPlayerStatus(message) { // 更新玩家設定面板的狀態訊息
  const status = document.getElementById("player-status"); // 取得面板狀態文字
  if (status) status.textContent = message; // 顯示目前角色或移動狀態
} // 結束狀態訊息更新函式
function positionIslandCamera() { // 依俯視角、水平角度與視距定位攝影機
  const elevationRadians = THREE.MathUtils.degToRad(cameraElevation); // 將攝影機俯視角轉成弧度
  const horizontalDistance = viewSize * Math.cos(elevationRadians); // 計算攝影機的水平距離
  const verticalDistance = viewSize * Math.sin(elevationRadians); // 計算攝影機的垂直距離
  islandCamera.position.set(cameraFocus.x + horizontalDistance * Math.sin(cameraAzimuth), cameraFocus.y + verticalDistance, cameraFocus.z + horizontalDistance * Math.cos(cameraAzimuth)); // 依焦點、水平角度、俯視角與縮放距離設定位置
  islandCamera.lookAt(cameraFocus); // 讓攝影機持續對準平滑移動的玩家焦點
} // 結束攝影機定位函式
function updateCameraFollow(elapsedSeconds) { // 平滑更新攝影機焦點以跟隨玩家
  if (!playerCharacter || !cameraFocus) return; // 玩家與攝影機焦點建立後才更新跟隨
  const deltaTime = Math.min(elapsedSeconds, 0.05); // 限制跟隨時間步長避免視窗切換後跳動
  const followAmount = 1 - Math.exp(-5 * deltaTime); // 依影格時間計算穩定的平滑插值比例
  cameraFocus.x += (playerCharacter.position.x - cameraFocus.x) * followAmount; // 平滑追蹤玩家水平座標
  cameraFocus.z += (playerCharacter.position.z - cameraFocus.z) * followAmount; // 平滑追蹤玩家深度座標
  positionIslandCamera(); // 依新的焦點更新攝影機位置
} // 結束攝影機跟隨函式
function moveIslandCamera(event) { // 依滑鼠移動更新攝影機角度
  if (cameraDragging && (event.buttons & 1) === 1) { // 僅在按住左鍵時以水平拖曳旋轉攝影機
    if (Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY) > 5) cameraDragMoved = true; // 超過點擊閾值後辨識為攝影機拖曳
    if (cameraDragMoved) { // 超過閾值後同時套用水平旋轉與垂直俯仰
      cameraAzimuth -= (event.clientX - previousPointerX) * 0.005; // 依水平拖曳距離旋轉攝影機方位
      cameraElevation = THREE.MathUtils.clamp(cameraElevation - (event.clientY - previousPointerY) * 0.12, 15, 50); // 依垂直拖曳調整 15 至 50 度俯仰角
    } // 結束拖曳角度更新
  } // 結束左鍵拖曳判斷
  previousPointerX = event.clientX; // 更新下一次拖曳所需的滑鼠水平位置
  previousPointerY = event.clientY; // 更新下一次拖曳所需的滑鼠垂直位置
  positionIslandCamera(); // 套用新的俯視角與水平旋轉
} // 結束滑鼠移動控制函式
function beginIslandCameraDrag(event) { // 開始左鍵按住並拖曳攝影機
  if (event.button !== 0) return; // 忽略右鍵與其他滑鼠按鍵
  event.preventDefault(); // 避免左鍵操作觸發瀏覽器預設選取
  cameraDragging = true; // 設定攝影機進入拖曳狀態
  previousPointerX = event.clientX; // 儲存拖曳起始的水平位置
  previousPointerY = event.clientY; // 儲存拖曳起始的垂直位置
  dragStartX = event.clientX; // 儲存辨識點擊與拖曳所需的起始水平位置
  dragStartY = event.clientY; // 儲存辨識點擊與拖曳所需的起始垂直位置
  cameraDragMoved = false; // 重設本次按壓的拖曳判斷狀態
  islandRenderer.domElement.style.cursor = "grabbing"; // 顯示正在抓取場景的游標
  islandRenderer.domElement.setPointerCapture(event.pointerId); // 即使游標移出畫布也持續接收拖曳事件
} // 結束左鍵拖曳開始函式
function endIslandCameraDrag(event) { // 結束攝影機左鍵拖曳
  if (event.button !== 0 && event.type === "pointerup") return; // 忽略非左鍵放開事件
  if (event.type === "pointerup" && !cameraDragMoved) movePlayerToPointer(event); // 未拖曳時將點擊的平台位置設為目的地
  cameraDragging = false; // 清除攝影機拖曳狀態
  cameraDragMoved = false; // 清除本次點擊或拖曳判斷
  if (islandRenderer) islandRenderer.domElement.style.cursor = "grab"; // 將游標恢復為可抓取狀態
} // 結束左鍵拖曳結束函式
function zoomIslandScene(wheelDelta) { // 依滑鼠滾輪調整場景視距
  viewSize = THREE.MathUtils.clamp(viewSize + wheelDelta * 0.018, 20, 70); // 將縮放視距限制在合理範圍
  positionIslandCamera(); // 更新攝影機位置以完成縮放
} // 結束滾輪縮放函式
function resizeIslandScene() { // 配合瀏覽器尺寸調整繪圖器與攝影機
  if (!islandRenderer || !islandCamera) return; // 避免初始化前執行尺寸更新
  const width = Math.max(1, window.innerWidth); // 取得有效的視窗寬度
  const height = Math.max(1, window.innerHeight); // 取得有效的視窗高度
  islandRenderer.setSize(width, height); // 更新 Three.js 畫布尺寸
  islandCamera.aspect = width / height; // 更新攝影機畫面比例
  islandCamera.updateProjectionMatrix(); // 套用新的攝影機投影矩陣
} // 結束尺寸調整函式
function renderIslandScene(elapsedSeconds, movementInput) { // 更新人物位置並繪製每一影格
  if (!islandRenderer || !islandScene) return; // 避免場景建立前嘗試繪圖
  islandClock += Math.min(elapsedSeconds, 0.05); // 限制單影格時間避免人物瞬間跳動
  movingPeople.forEach((walker) => { // 更新每一位行人與騎乘者
    const distance = (islandClock * walker.speed + walker.phase) % walker.totalLength; // 計算人物在整條路線上的位置
    let remaining = distance; // 保存目前所在路段內的位移
    let segmentIndex = 0; // 從路線的第一段開始搜尋
    while (segmentIndex < walker.segmentLengths.length - 1 && remaining > walker.segmentLengths[segmentIndex]) { // 找出人物所處的路段
      remaining -= walker.segmentLengths[segmentIndex]; // 扣除已經走過的路段長度
      segmentIndex += 1; // 前進至下一段路線
    } // 結束目前路段搜尋
    const start = walker.route[segmentIndex]; // 取得目前路段起點
    const end = walker.route[segmentIndex + 1]; // 取得目前路段終點
    const progress = remaining / walker.segmentLengths[segmentIndex]; // 計算路段內的移動比例
    walker.person.position.lerpVectors(start, end, progress); // 以線性插值移動人物至路線位置
    walker.person.rotation.y = end.x >= start.x ? 0 : Math.PI; // 讓人物朝著移動方向
    walker.person.userData.limbs.forEach((limb) => { // 更新每一段手腳關節動畫
      const limbPhase = islandClock * 7 + (limb.side > 0 ? Math.PI : 0); // 讓左右手腳以相反相位擺動
      const swing = Math.sin(limbPhase); // 計算手腳前後擺動幅度
      if (walker.cyclist && limb.kind === "arm") { // 讓騎士手臂保持伸向車把
        limb.upper.rotation.z = 0.4; // 將上臂朝自行車前方伸展
        limb.lower.rotation.z = 0.35; // 彎曲前臂接近車把位置
      } else if (walker.cyclist) { // 讓騎士雙腿配合踩踏動作
        limb.upper.rotation.z = 0.12 + swing * 0.2; // 小幅度擺動大腿
        limb.lower.rotation.z = 0.18 - swing * 0.25; // 配合踏板彎曲小腿
      } else if (limb.kind === "leg") { // 更新步行者的大腿與小腿
        limb.upper.rotation.z = swing * 0.48; // 讓大腿沿行走方向前後擺動
        limb.lower.rotation.z = Math.max(0, -swing) * 0.5; // 抬起後腿時彎曲膝關節
      } else { // 更新步行者的上臂與前臂
        limb.upper.rotation.z = -swing * 0.42; // 讓手臂與同側腿反向擺動
        limb.lower.rotation.z = swing * 0.16; // 讓前臂隨步伐輕微彎曲
      } // 結束不同人物姿勢更新
    }); // 結束四肢關節動畫更新
    if (walker.person.userData.petLegs) { // 有寵物時同步更新寵物步伐
      walker.person.userData.petLegs.forEach((leg, legIndex) => { leg.rotation.z = Math.sin(islandClock * 9 + (legIndex % 2) * Math.PI) * 0.28; }); // 讓寵物前後腿交替擺動
    } // 結束寵物步行動畫
    if (walker.cyclist && walker.person.userData.wheels) { // 更新腳踏車輪與踏板動畫
      walker.person.userData.wheels.forEach((wheel) => { wheel.rotation.z = -islandClock * walker.speed * 3; }); // 依移動速度旋轉兩個輪胎
    } // 結束腳踏車動畫更新
  }); // 結束所有人物動畫更新
  updatePlayerCharacter(elapsedSeconds, movementInput); // 更新方向鍵、目的地移動與步行動畫
  updateCameraFollow(elapsedSeconds); // 平滑跟隨玩家角色
  islandRenderer.render(islandScene, islandCamera); // 使用透視攝影機繪製完整 3D 場景
} // 結束場景渲染函式
