import * as THREE from 'three';

// ========================================================
// 1. 建立 3D 場景、透視相機與渲染器
// ========================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb); // 晴朗藍天背景
scene.fog = new THREE.Fog(0x87ceeb, 26, 68); // 遠處柔和霧氣增加空間深度

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true; // 啟用即時陰影
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// ========================================================
// 2. 設定環境光與太陽光（方向光）
// ========================================================
const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff7ed, 0.95);
sunLight.position.set(18, 32, 16);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 85;
const shadowBound = 24;
sunLight.shadow.camera.left = -shadowBound;
sunLight.shadow.camera.right = shadowBound;
sunLight.shadow.camera.top = shadowBound;
sunLight.shadow.camera.bottom = -shadowBound;
scene.add(sunLight);

// ========================================================
// 3. 建立 40×40 草地與多條小鎮道路
// ========================================================
const TOWN_LIMIT = 19.2; // 限制主角不能走出 40×40 草地邊界

const grassGeo = new THREE.PlaneGeometry(40, 40);
const grassMat = new THREE.MeshStandardMaterial({ color: 0x52a343, roughness: 0.9 });
const grassGround = new THREE.Mesh(grassGeo, grassMat);
grassGround.rotation.x = -Math.PI / 2;
grassGround.receiveShadow = true;
scene.add(grassGround);

// 建立柏油道路與黃色虛線標線的函式
const roadMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.85 });
const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

function createRoad(width, depth, x, z, isHorizontal) {
  const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, depth), roadMat);
  roadMesh.position.set(x, 0.02, z);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // 繪製道路中央黃色虛線
  const length = isHorizontal ? width : depth;
  const count = Math.floor(length / 2.5);
  for (let i = 0; i < count; i++) {
    const offset = -length / 2 + 1.25 + i * 2.5;
    const stripeGeo = isHorizontal
      ? new THREE.BoxGeometry(1.1, 0.05, 0.14)
      : new THREE.BoxGeometry(0.14, 0.05, 1.1);
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.set(
      isHorizontal ? x + offset : x,
      0.03,
      isHorizontal ? z : z + offset
    );
    scene.add(stripe);
  }
}

// 鋪設一條縱向主幹道與兩條橫向道路
createRoad(4.4, 40, 0, 0, false);
createRoad(40, 3.8, 0, 4.5, true);
createRoad(40, 3.6, 0, -9.5, true);

// 存放所有建築物與樹木的碰撞邊界（防止主角穿牆）
const obstacles = [];

// ========================================================
// 4. 建造多棟顏色不同的房子（方塊主體 + 四角錐屋頂）
// ========================================================
function createHouse(x, z, width, height, depth, wallColor, roofColor, rotY = 0) {
  const house = new THREE.Group();
  house.position.set(x, 0, z);
  house.rotation.y = rotY;

  // 方塊牆身
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color: wallColor })
  );
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // 四角錐屋頂（ConeGeometry 的徑向分段數設為 4 即為四角錐）
  const roofH = height * 0.6;
  const roofR = Math.max(width, depth) * 0.78;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(roofR, roofH, 4),
    new THREE.MeshStandardMaterial({ color: roofColor })
  );
  roof.position.y = height + roofH / 2;
  roof.rotation.y = Math.PI / 4; // 旋轉 45 度讓屋頂四邊與牆壁對齊
  roof.castShadow = true;
  house.add(roof);

  // 裝飾木門與兩扇窗戶
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.6, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  door.position.set(0, 0.8, depth / 2 + 0.02);
  house.add(door);

  const windowMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe });
  const winLeft = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.1), windowMat);
  winLeft.position.set(-width * 0.28, height * 0.6, depth / 2 + 0.02);
  house.add(winLeft);

  const winRight = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.1), windowMat);
  winRight.position.set(width * 0.28, height * 0.6, depth / 2 + 0.02);
  house.add(winRight);

  scene.add(house);

  // 登錄建築物的水平碰撞範圍
  const rotated = Math.abs(Math.sin(rotY)) > 0.5;
  const halfW = (rotated ? depth : width) / 2 + 0.35;
  const halfD = (rotated ? width : depth) / 2 + 0.35;
  obstacles.push({
    minX: x - halfW,
    maxX: x + halfW,
    minZ: z - halfD,
    maxZ: z + halfD
  });
}

// 建造 4 棟不同配色的民宅（加上電玩店與書店共 6 棟建築）
createHouse(-9.5, 11.8, 4.4, 3.2, 4.0, 0xfef3c7, 0xdc2626, 0);          // 奶油黃牆 + 紅屋頂
createHouse(9.5, 11.8, 4.8, 3.5, 4.2, 0xdbeafe, 0x2563eb, 0);           // 天空藍牆 + 寶藍屋頂
createHouse(-11.0, -2.5, 4.2, 3.0, 4.2, 0xfce7f3, 0xdb2777, Math.PI / 2); // 櫻花粉牆 + 桃紅屋頂
createHouse(11.0, -3.0, 4.5, 3.3, 4.0, 0xd1fae5, 0x059669, -Math.PI / 2); // 薄荷綠牆 + 翠綠屋頂

// ========================================================
// 5. 建造「電玩店」（深紫色大房子 + 抬高不被遮住的霓虹招牌 + 可旋轉開門）
// ========================================================
const ARCADE_POS = new THREE.Vector3(-8.5, 0, -15.0);
const arcadeGroup = new THREE.Group();
arcadeGroup.position.copy(ARCADE_POS);
scene.add(arcadeGroup);

const arcadeW = 6.8;
const arcadeH = 4.4;
const arcadeD = 5.2;
const arcadeRoofH = 2.4;

// 深紫色大房子主體
const arcadeBody = new THREE.Mesh(
  new THREE.BoxGeometry(arcadeW, arcadeH, arcadeD),
  new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.55 })
);
arcadeBody.position.y = arcadeH / 2;
arcadeBody.castShadow = true;
arcadeBody.receiveShadow = true;
arcadeGroup.add(arcadeBody);

// 電玩店四角錐屋頂
const arcadeRoof = new THREE.Mesh(
  new THREE.ConeGeometry(Math.max(arcadeW, arcadeD) * 0.76, arcadeRoofH, 4),
  new THREE.MeshStandardMaterial({ color: 0x581c87 })
);
arcadeRoof.position.y = arcadeH + arcadeRoofH / 2;
arcadeRoof.rotation.y = Math.PI / 4;
arcadeRoof.castShadow = true;
arcadeGroup.add(arcadeRoof);

// 使用 CanvasTexture 製作屋頂招牌：「GAME 電玩店」（霓虹粉紅字）
function createSignTexture(text, bgColor, borderColor, glowColor, mainColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  // 深色底板與發光外框
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  // 發光文字
  ctx.font = '900 54px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 24;
  ctx.fillStyle = mainColor;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  // 內層高亮度光暈
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  return new THREE.CanvasTexture(canvas);
}

// 【修正】將電玩店招牌往上提升至屋頂上方（y = arcadeH + arcadeRoofH + 0.85），完全不被屋頂遮擋
const signPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b });
const leftSignPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8), signPoleMat);
leftSignPost.position.set(-1.8, arcadeH + arcadeRoofH + 0.1, 0.4);
arcadeGroup.add(leftSignPost);

const rightSignPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8), signPoleMat);
rightSignPost.position.set(1.8, arcadeH + arcadeRoofH + 0.1, 0.4);
arcadeGroup.add(rightSignPost);

const arcadeSignMesh = new THREE.Mesh(
  new THREE.BoxGeometry(5.4, 1.55, 0.25),
  [
    signPoleMat,
    signPoleMat,
    signPoleMat,
    signPoleMat,
    new THREE.MeshBasicMaterial({
      map: createSignTexture('GAME 電玩店', '#120321', '#ff2a85', '#ff1493', '#ff69b4')
    }),
    signPoleMat
  ]
);
// 放在屋頂頂端之上並稍微前移，確保從正面與斜角都能完整看到整塊招牌
arcadeSignMesh.position.set(0, arcadeH + arcadeRoofH + 0.85, 0.4);
arcadeGroup.add(arcadeSignMesh);

// 電玩店門後方深色入口背景
const arcadeInteriorDark = new THREE.Mesh(
  new THREE.BoxGeometry(1.4, 2.3, 0.14),
  new THREE.MeshBasicMaterial({ color: 0x050208 })
);
arcadeInteriorDark.position.set(0, 1.15, arcadeD / 2 + 0.01);
arcadeGroup.add(arcadeInteriorDark);

// 電玩店發光粉紅門框
const arcadeFrameMat = new THREE.MeshStandardMaterial({
  color: 0xf472b6,
  emissive: 0xdb2777,
  emissiveIntensity: 0.45
});
const aFrameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.4, 0.24), arcadeFrameMat);
aFrameLeft.position.set(-0.75, 1.2, arcadeD / 2 + 0.05);
arcadeGroup.add(aFrameLeft);

const aFrameRight = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.4, 0.24), arcadeFrameMat);
aFrameRight.position.set(0.75, 1.2, arcadeD / 2 + 0.05);
arcadeGroup.add(aFrameRight);

const aFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.15, 0.24), arcadeFrameMat);
aFrameTop.position.set(0, 2.4, arcadeD / 2 + 0.05);
arcadeGroup.add(aFrameTop);

// 電玩店門軸樞紐（繞左門邊轉開）
const arcadeDoorHinge = new THREE.Group();
arcadeDoorHinge.position.set(-0.68, 0, arcadeD / 2 + 0.06);
arcadeGroup.add(arcadeDoorHinge);

const arcadeDoor = new THREE.Mesh(
  new THREE.BoxGeometry(1.36, 2.28, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3 })
);
arcadeDoor.position.set(0.68, 1.14, 0);
arcadeDoor.castShadow = true;
arcadeDoorHinge.add(arcadeDoor);

const arcadeKnob = new THREE.Mesh(
  new THREE.SphereGeometry(0.08, 12, 12),
  new THREE.MeshStandardMaterial({ color: 0xfacc15 })
);
arcadeKnob.position.set(1.18, 1.1, 0.08);
arcadeDoorHinge.add(arcadeKnob);

// 電玩店碰撞盒與門口座標
obstacles.push({
  minX: ARCADE_POS.x - arcadeW / 2 - 0.35,
  maxX: ARCADE_POS.x + arcadeW / 2 + 0.35,
  minZ: ARCADE_POS.z - arcadeD / 2 - 0.35,
  maxZ: ARCADE_POS.z + arcadeD / 2 + 0.35
});

const ARCADE_DOOR_FRONT = new THREE.Vector3(ARCADE_POS.x, 0, ARCADE_POS.z + arcadeD / 2 + 1.1);
const ARCADE_DOOR_INSIDE = new THREE.Vector3(ARCADE_POS.x, 0, ARCADE_POS.z + arcadeD / 2 - 0.8);

// ========================================================
// 6. 新增商店：「智慧書店」（暖琥珀色大房子 + 屋頂上方招牌 + 可旋轉開門）
// ========================================================
const BOOKSTORE_POS = new THREE.Vector3(8.5, 0, -15.0);
const bookstoreGroup = new THREE.Group();
bookstoreGroup.position.copy(BOOKSTORE_POS);
scene.add(bookstoreGroup);

const bookW = 6.6;
const bookH = 4.2;
const bookD = 5.0;
const bookRoofH = 2.3;

// 暖木棕／琥珀色書店牆體
const bookBody = new THREE.Mesh(
  new THREE.BoxGeometry(bookW, bookH, bookD),
  new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 })
);
bookBody.position.y = bookH / 2;
bookBody.castShadow = true;
bookBody.receiveShadow = true;
bookstoreGroup.add(bookBody);

// 書店深綠四角錐屋頂
const bookRoof = new THREE.Mesh(
  new THREE.ConeGeometry(Math.max(bookW, bookD) * 0.76, bookRoofH, 4),
  new THREE.MeshStandardMaterial({ color: 0x166534 })
);
bookRoof.position.y = bookH + bookRoofH / 2;
bookRoof.rotation.y = Math.PI / 4;
bookRoof.castShadow = true;
bookstoreGroup.add(bookRoof);

// 書店屋頂上方招牌：「BOOK 智慧書店」（同樣架高於屋頂上方，清晰不被遮擋）
const bookPostMat = new THREE.MeshStandardMaterial({ color: 0x451a03 });
const bLeftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8), bookPostMat);
bLeftPost.position.set(-1.8, bookH + bookRoofH + 0.1, 0.4);
bookstoreGroup.add(bLeftPost);

const bRightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8), bookPostMat);
bRightPost.position.set(1.8, bookH + bookRoofH + 0.1, 0.4);
bookstoreGroup.add(bRightPost);

const bookSignMesh = new THREE.Mesh(
  new THREE.BoxGeometry(5.4, 1.55, 0.25),
  [
    bookPostMat,
    bookPostMat,
    bookPostMat,
    bookPostMat,
    new THREE.MeshBasicMaterial({
      map: createSignTexture('BOOK 智慧書店', '#1c1917', '#f59e0b', '#fbbf24', '#fde047')
    }),
    bookPostMat
  ]
);
bookSignMesh.position.set(0, bookH + bookRoofH + 0.85, 0.4);
bookstoreGroup.add(bookSignMesh);

// 書店櫥窗裝飾（左右兩側暖黃落地窗）
const bookWinMat = new THREE.MeshStandardMaterial({
  color: 0xfef3c7,
  emissive: 0xf59e0b,
  emissiveIntensity: 0.3
});
const bWinLeft = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 0.12), bookWinMat);
bWinLeft.position.set(-2.0, 1.5, bookD / 2 + 0.03);
bookstoreGroup.add(bWinLeft);

const bWinRight = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 0.12), bookWinMat);
bWinRight.position.set(2.0, 1.5, bookD / 2 + 0.03);
bookstoreGroup.add(bWinRight);

// 書店門後方深色背景
const bookInteriorDark = new THREE.Mesh(
  new THREE.BoxGeometry(1.4, 2.3, 0.14),
  new THREE.MeshBasicMaterial({ color: 0x0c0a09 })
);
bookInteriorDark.position.set(0, 1.15, bookD / 2 + 0.01);
bookstoreGroup.add(bookInteriorDark);

// 書店金黃色門框
const bookFrameMat = new THREE.MeshStandardMaterial({
  color: 0xfbbf24,
  emissive: 0xd97706,
  emissiveIntensity: 0.35
});
const bFrameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.4, 0.24), bookFrameMat);
bFrameLeft.position.set(-0.75, 1.2, bookD / 2 + 0.05);
bookstoreGroup.add(bFrameLeft);

const bFrameRight = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.4, 0.24), bookFrameMat);
bFrameRight.position.set(0.75, 1.2, bookD / 2 + 0.05);
bookstoreGroup.add(bFrameRight);

const bFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.15, 0.24), bookFrameMat);
bFrameTop.position.set(0, 2.4, bookD / 2 + 0.05);
bookstoreGroup.add(bFrameTop);

// 書店門軸樞紐（繞左門邊轉開）
const bookDoorHinge = new THREE.Group();
bookDoorHinge.position.set(-0.68, 0, bookD / 2 + 0.06);
bookstoreGroup.add(bookDoorHinge);

const bookDoor = new THREE.Mesh(
  new THREE.BoxGeometry(1.36, 2.28, 0.1),
  new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35 })
);
bookDoor.position.set(0.68, 1.14, 0);
bookDoor.castShadow = true;
bookDoorHinge.add(bookDoor);

const bookKnob = new THREE.Mesh(
  new THREE.SphereGeometry(0.08, 12, 12),
  new THREE.MeshStandardMaterial({ color: 0xfef08a })
);
bookKnob.position.set(1.18, 1.1, 0.08);
bookDoorHinge.add(bookKnob);

// 書店碰撞盒與門口座標
obstacles.push({
  minX: BOOKSTORE_POS.x - bookW / 2 - 0.35,
  maxX: BOOKSTORE_POS.x + bookW / 2 + 0.35,
  minZ: BOOKSTORE_POS.z - bookD / 2 - 0.35,
  maxZ: BOOKSTORE_POS.z + bookD / 2 + 0.35
});

const BOOK_DOOR_FRONT = new THREE.Vector3(BOOKSTORE_POS.x, 0, BOOKSTORE_POS.z + bookD / 2 + 1.1);
const BOOK_DOOR_INSIDE = new THREE.Vector3(BOOKSTORE_POS.x, 0, BOOKSTORE_POS.z + bookD / 2 - 0.8);

// ========================================================
// 7. 種植不同顏色的多棵樹
// ========================================================
const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
const treeColors = [0x16a34a, 0x22c55e, 0x84cc16, 0xeab308, 0xf97316]; // 翠綠、草綠、嫩綠、金黃、橘紅

function createTree(x, z, scale, crownColor) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  // 圓柱形樹幹
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * scale, 0.32 * scale, 1.6 * scale, 10),
    treeTrunkMat
  );
  trunk.position.y = 0.8 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  // 雙層圓錐樹冠
  const crownMat = new THREE.MeshStandardMaterial({ color: crownColor });
  const lowerCrown = new THREE.Mesh(new THREE.ConeGeometry(1.3 * scale, 2.2 * scale, 10), crownMat);
  lowerCrown.position.y = 2.2 * scale;
  lowerCrown.castShadow = true;
  tree.add(lowerCrown);

  const upperCrown = new THREE.Mesh(new THREE.ConeGeometry(0.95 * scale, 1.8 * scale, 10), crownMat);
  upperCrown.position.y = 3.2 * scale;
  upperCrown.castShadow = true;
  tree.add(upperCrown);

  scene.add(tree);

  // 樹幹碰撞盒
  obstacles.push({
    minX: x - 0.45 * scale,
    maxX: x + 0.45 * scale,
    minZ: z - 0.45 * scale,
    maxZ: z + 0.45 * scale
  });
}

// 調整樹木位置，確保不擋住電玩店與書店門口動線
const treeCoords = [
  [-15, 14, 1.1], [-16, 8, 0.95], [-4.5, 13, 1.2], [4.5, 13, 1.0],
  [15, 13, 1.15], [16, 7, 0.9], [-16, -2, 1.1], [-5, -2.5, 0.9],
  [5, -2.5, 1.05], [16, -4, 1.2], [-15, -15, 1.15], [0, -16.5, 1.05],
  [15, -15, 1.05]
];

treeCoords.forEach(([tx, tz, sc], idx) => {
  createTree(tx, tz, sc, treeColors[idx % treeColors.length]);
});

// ========================================================
// 8. 組合主角 3D 模型（方塊身體、球形頭、圓柱手腳、紅色帽子）
// ========================================================
const player = new THREE.Group();
player.position.set(0, 0, 2.5);
player.rotation.y = Math.PI; // 初始朝向北方（商店街區方向）
scene.add(player);

// 方塊身體
const torso = new THREE.Mesh(
  new THREE.BoxGeometry(0.75, 0.9, 0.45),
  new THREE.MeshStandardMaterial({ color: 0x2563eb })
);
torso.position.y = 1.05;
torso.castShadow = true;
player.add(torso);

// 球形頭部
const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.38, 20, 20),
  new THREE.MeshStandardMaterial({ color: 0xfed7aa })
);
head.position.y = 1.88;
head.castShadow = true;
player.add(head);

// 雙眼（標示角色正面朝向）
const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
leftEye.position.set(-0.13, 1.92, 0.34);
player.add(leftEye);

const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
rightEye.position.set(0.13, 1.92, 0.34);
player.add(rightEye);

// 紅色帽子（圓柱帽頂 + 帽簷）
const hatMat = new THREE.MeshStandardMaterial({ color: 0xdc2626 });
const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.28, 16), hatMat);
hatTop.position.y = 2.22;
hatTop.castShadow = true;
player.add(hatTop);

const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16), hatMat);
hatBrim.position.set(0, 2.1, 0.08);
hatBrim.castShadow = true;
player.add(hatBrim);

// 圓柱左手臂與右手臂（以肩膀為旋轉軸心）
const armGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.72, 12);
const armMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa });

const leftArmPivot = new THREE.Group();
leftArmPivot.position.set(-0.5, 1.42, 0);
const leftArm = new THREE.Mesh(armGeo, armMat);
leftArm.position.y = -0.32;
leftArm.castShadow = true;
leftArmPivot.add(leftArm);
player.add(leftArmPivot);

const rightArmPivot = new THREE.Group();
rightArmPivot.position.set(0.5, 1.42, 0);
const rightArm = new THREE.Mesh(armGeo, armMat);
rightArm.position.y = -0.32;
rightArm.castShadow = true;
rightArmPivot.add(rightArm);
player.add(rightArmPivot);

// 圓柱左腿與右腿（以髖關節為旋轉軸心）
const legGeo = new THREE.CylinderGeometry(0.13, 0.12, 0.65, 12);
const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });

const leftLegPivot = new THREE.Group();
leftLegPivot.position.set(-0.2, 0.62, 0);
const leftLeg = new THREE.Mesh(legGeo, legMat);
leftLeg.position.y = -0.31;
leftLeg.castShadow = true;
leftLegPivot.add(leftLeg);
player.add(leftLegPivot);

const rightLegPivot = new THREE.Group();
rightLegPivot.position.set(0.2, 0.62, 0);
const rightLeg = new THREE.Mesh(legGeo, legMat);
rightLeg.position.y = -0.31;
rightLeg.castShadow = true;
rightLegPivot.add(rightLeg);
player.add(rightLegPivot);

// 滑鼠點擊地面行走時的目標光圈標記
const clickMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.25, 0.42, 24),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
);
clickMarker.rotation.x = -Math.PI / 2;
clickMarker.position.y = 0.06;
clickMarker.visible = false;
scene.add(clickMarker);

// ========================================================
// 9. 操作控制（鍵盤 WASD/方向鍵、滑鼠點擊移動、手機觸控按鈕）
// ========================================================
const moveKeys = { up: false, down: false, left: false, right: false };
let targetPoint = null; // 滑鼠點擊地面目標座標

window.addEventListener('keydown', (e) => {
  if (state !== 'ROAMING') return;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') { moveKeys.up = true; targetPoint = null; }
  if (e.code === 'ArrowDown' || e.code === 'KeyS') { moveKeys.down = true; targetPoint = null; }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { moveKeys.left = true; targetPoint = null; }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') { moveKeys.right = true; targetPoint = null; }
  if (e.code === 'KeyE') {
    attemptOpenNearbyDoor();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowUp' || e.code === 'KeyW') moveKeys.up = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') moveKeys.down = false;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveKeys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') moveKeys.right = false;
});

// 綁定手機左下角方向按鈕長按事件
function setupTouchButton(id, dirKey) {
  const el = document.getElementById(id);
  if (!el) return;
  const onDown = (e) => {
    e.preventDefault();
    if (state !== 'ROAMING') return;
    moveKeys[dirKey] = true;
    targetPoint = null;
    el.classList.add('pressed');
  };
  const onUp = (e) => {
    e.preventDefault();
    moveKeys[dirKey] = false;
    el.classList.remove('pressed');
  };
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointerleave', onUp);
  el.addEventListener('pointercancel', onUp);
}

setupTouchButton('btn-up', 'up');
setupTouchButton('btn-down', 'down');
setupTouchButton('btn-left', 'left');
setupTouchButton('btn-right', 'right');

// 綁定手機右下角圓形「E」按鈕
const actionBtn = document.getElementById('btn-action');
actionBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  actionBtn.classList.add('pressed');
  if (state === 'ROAMING') {
    attemptOpenNearbyDoor();
  }
});
actionBtn.addEventListener('pointerup', () => actionBtn.classList.remove('pressed'));

// 滑鼠按下畫面某一點，角色自動走到該點
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (state !== 'ROAMING') return;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(grassGround);
  if (hits.length > 0) {
    const hitPos = hits[0].point;
    const clampedX = THREE.MathUtils.clamp(hitPos.x, -TOWN_LIMIT, TOWN_LIMIT);
    const clampedZ = THREE.MathUtils.clamp(hitPos.z, -TOWN_LIMIT, TOWN_LIMIT);
    targetPoint = new THREE.Vector3(clampedX, 0, clampedZ);
    clickMarker.position.set(clampedX, 0.06, clampedZ);
    clickMarker.visible = true;
  }
});

// ========================================================
// 10. 書店加減乘除數學題系統（進入書店後顯示）
// ========================================================
const bookstoreModal = document.getElementById('bookstore-modal');
const mathProgress = document.getElementById('math-progress');
const mathQuestionEl = document.getElementById('math-question');
const mathAnswerInput = document.getElementById('math-answer-input');
const mathSubmitBtn = document.getElementById('math-submit-btn');
const mathFeedback = document.getElementById('math-feedback');
const bookstoreExitBtn = document.getElementById('bookstore-exit-btn');

let mathCurrentIndex = 0;
let mathCorrectAnswer = 0;
let mathScore = 0;

// 隨機產生一題加減乘除整數數學題
function generateMathQuestion() {
  const ops = ['+', '-', '×', '÷'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a = 0;
  let b = 0;

  if (op === '+') {
    a = Math.floor(Math.random() * 25) + 5;
    b = Math.floor(Math.random() * 25) + 5;
    mathCorrectAnswer = a + b;
  } else if (op === '-') {
    a = Math.floor(Math.random() * 30) + 15;
    b = Math.floor(Math.random() * 14) + 1;
    mathCorrectAnswer = a - b;
  } else if (op === '×') {
    a = Math.floor(Math.random() * 9) + 2;
    b = Math.floor(Math.random() * 9) + 2;
    mathCorrectAnswer = a * b;
  } else {
    // 除法確保整除
    b = Math.floor(Math.random() * 8) + 2;
    mathCorrectAnswer = Math.floor(Math.random() * 9) + 2;
    a = b * mathCorrectAnswer;
  }

  mathProgress.textContent = `第 ${mathCurrentIndex + 1} / 3 題`;
  mathQuestionEl.textContent = `${a} ${op} ${b} = ?`;
  mathAnswerInput.value = '';
  mathFeedback.textContent = '';
  setTimeout(() => mathAnswerInput.focus(), 50);
}

// 開啟書店數學測驗畫面
function openBookstoreQuiz() {
  mathCurrentIndex = 0;
  mathScore = 0;
  bookstoreModal.classList.remove('hidden');
  generateMathQuestion();
}

// 驗證作答結果
function checkMathAnswer() {
  const rawVal = mathAnswerInput.value.trim();
  if (rawVal === '') {
    mathFeedback.style.color = '#d97706';
    mathFeedback.textContent = '請先輸入數字答案喔！';
    return;
  }

  const userAns = Number(rawVal);
  if (userAns === mathCorrectAnswer) {
    mathScore++;
    mathCurrentIndex++;
    mathFeedback.style.color = '#16a34a';
    mathFeedback.textContent = '答對了！太棒了！';

    if (mathCurrentIndex >= 3) {
      // 完成 3 題數學挑戰，關閉書店視窗並走出書店歡呼
      setTimeout(() => {
        bookstoreModal.classList.add('hidden');
        onShopCleared('BOOKSTORE', mathScore);
      }, 650);
    } else {
      setTimeout(() => {
        generateMathQuestion();
      }, 650);
    }
  } else {
    mathFeedback.style.color = '#dc2626';
    mathFeedback.textContent = `算錯囉，再想一下！（提示：不是 ${userAns}）`;
    mathAnswerInput.select();
  }
}

mathSubmitBtn.addEventListener('click', checkMathAnswer);
mathAnswerInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    checkMathAnswer();
  }
});

// 點擊暫時離開書店
bookstoreExitBtn.addEventListener('click', () => {
  bookstoreModal.classList.add('hidden');
  onShopCleared('BOOKSTORE', mathScore, false);
});

// ========================================================
// 11. 碰撞檢查與進出電玩店、書店邏輯
// ========================================================
const promptText = document.getElementById('prompt-text');
const fadeOverlay = document.getElementById('fade-overlay');
const gameFrame = document.getElementById('game-frame');
const clearBanner = document.getElementById('clear-banner');

// 狀態機：'ROAMING' | 'ENTERING' | 'IN_GAME' | 'EXITING'
let state = 'ROAMING';
let activeShop = null; // 'ARCADE' 或 'BOOKSTORE'
let arcadeDoorAngle = 0;
let desiredArcadeDoorAngle = 0;
let bookDoorAngle = 0;
let desiredBookDoorAngle = 0;
let walkTime = 0;
let exitTimer = 0;

// 判斷座標是否超出小鎮或撞到房子與樹木
function checkCollision(x, z) {
  if (Math.abs(x) > TOWN_LIMIT || Math.abs(z) > TOWN_LIMIT) {
    return true;
  }
  for (const box of obstacles) {
    if (x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ) {
      return true;
    }
  }
  return false;
}

// 靠近任一商店門口 2 公尺內按 E：門轉開 → 主角走進去、畫面變黑 → 開啟對應體驗
function attemptOpenNearbyDoor() {
  if (state !== 'ROAMING') return;

  const distArcade = player.position.distanceTo(ARCADE_DOOR_FRONT);
  const distBook = player.position.distanceTo(BOOK_DOOR_FRONT);

  if (distArcade <= 2.0) {
    startEnterShop('ARCADE');
  } else if (distBook <= 2.0) {
    startEnterShop('BOOKSTORE');
  }
}

function startEnterShop(shopType) {
  state = 'ENTERING';
  activeShop = shopType;
  targetPoint = null;
  clickMarker.visible = false;
  promptText.classList.add('hidden');

  // 步驟 1：對應商店的門繞著門邊轉開
  if (shopType === 'ARCADE') {
    desiredArcadeDoorAngle = -Math.PI * 0.6;
  } else {
    desiredBookDoorAngle = -Math.PI * 0.6;
  }

  // 步驟 2：主角走進門裡，畫面淡出變黑
  setTimeout(() => {
    fadeOverlay.classList.add('active');
  }, 550);

  // 步驟 3：切換至電玩店 p5.js 遊戲或書店數學題介面
  setTimeout(() => {
    state = 'IN_GAME';
    if (shopType === 'ARCADE') {
      gameFrame.src = 'game/index.html';
      gameFrame.classList.add('visible');
      gameFrame.onload = () => {
        gameFrame.focus();
        if (gameFrame.contentWindow) {
          gameFrame.contentWindow.focus();
        }
      };
    } else {
      openBookstoreQuiz();
    }
  }, 1150);
}

// 接收 game/index.html 走到出口時送出的 postMessage({ type: "game-cleared", score })
window.addEventListener('message', (event) => {
  const msg = event.data;
  if (msg && msg.type === 'game-cleared') {
    const score = msg.score ?? 3;
    onShopCleared('ARCADE', score, true);
  }
});

// 過關返回小鎮：關閉遊戲、主角從門裡往外跑並跳起舉雙手、顯示得分橫幅、最後關門
function onShopCleared(shopType, score, showBanner = true) {
  if (shopType === 'ARCADE') {
    gameFrame.classList.remove('visible');
    gameFrame.src = '';
    player.position.copy(ARCADE_DOOR_INSIDE);
    arcadeDoorAngle = -Math.PI * 0.6;
    desiredArcadeDoorAngle = -Math.PI * 0.6;
  } else {
    player.position.copy(BOOK_DOOR_INSIDE);
    bookDoorAngle = -Math.PI * 0.6;
    desiredBookDoorAngle = -Math.PI * 0.6;
  }

  player.rotation.y = 0; // 面向門外（南方）
  state = 'EXITING';
  exitTimer = 0;

  // 黑幕淡出回到 3D 小鎮畫面
  fadeOverlay.classList.remove('active');

  // 上方跳出過關得分橫幅
  if (showBanner) {
    const label = shopType === 'ARCADE' ? '電玩店闖關完成' : '智慧書店數學完成';
    clearBanner.textContent = `${label}！得分 ${score} / 3`;
    clearBanner.classList.remove('hidden');
  }

  // 1.3 秒後把門關上
  setTimeout(() => {
    if (shopType === 'ARCADE') {
      desiredArcadeDoorAngle = 0;
    } else {
      desiredBookDoorAngle = 0;
    }
  }, 1300);

  // 2.2 秒後結束歡呼動作，恢復自由行走
  setTimeout(() => {
    player.position.y = 0;
    leftArmPivot.rotation.x = 0;
    rightArmPivot.rotation.x = 0;
    leftLegPivot.rotation.x = 0;
    rightLegPivot.rotation.x = 0;
    state = 'ROAMING';
    activeShop = null;
  }, 2200);

  // 6 秒後自動隱藏過關橫幅
  if (showBanner) {
    setTimeout(() => {
      clearBanner.classList.add('hidden');
    }, 6000);
  }
}

// ========================================================
// 12. 主動畫迴圈（角色移動、手腳擺動、門旋轉、相機跟隨）
// ========================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // 平滑更新電玩店與書店門板繞軸旋轉的角度
  arcadeDoorAngle += (desiredArcadeDoorAngle - arcadeDoorAngle) * Math.min(1, dt * 8);
  arcadeDoorHinge.rotation.y = arcadeDoorAngle;

  bookDoorAngle += (desiredBookDoorAngle - bookDoorAngle) * Math.min(1, dt * 8);
  bookDoorHinge.rotation.y = bookDoorAngle;

  let isWalking = false;

  if (state === 'ROAMING') {
    const moveSpeed = 5.2;
    const turnSpeed = 2.8;

    // 鍵盤或觸控按鈕左右轉彎
    if (moveKeys.left) player.rotation.y += turnSpeed * dt;
    if (moveKeys.right) player.rotation.y -= turnSpeed * dt;

    // 鍵盤或觸控按鈕前後行走
    let forward = 0;
    if (moveKeys.up) forward += 1;
    if (moveKeys.down) forward -= 1;

    if (forward !== 0) {
      isWalking = true;
      clickMarker.visible = false;
      const step = forward * moveSpeed * dt;
      const nextX = player.position.x + Math.sin(player.rotation.y) * step;
      const nextZ = player.position.z + Math.cos(player.rotation.y) * step;

      // 碰到房子或邊界就停住
      if (!checkCollision(nextX, player.position.z)) player.position.x = nextX;
      if (!checkCollision(player.position.x, nextZ)) player.position.z = nextZ;
    } else if (targetPoint) {
      // 滑鼠點擊地面某處，主角自動朝該點移動
      const dx = targetPoint.x - player.position.x;
      const dz = targetPoint.z - player.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.15) {
        isWalking = true;
        const angle = Math.atan2(dx, dz);
        player.rotation.y = angle;

        const step = Math.min(moveSpeed * dt, dist);
        const nextX = player.position.x + Math.sin(angle) * step;
        const nextZ = player.position.z + Math.cos(angle) * step;

        if (!checkCollision(nextX, nextZ)) {
          player.position.x = nextX;
          player.position.z = nextZ;
        } else {
          // 撞到房子時停住並取消目標點
          targetPoint = null;
          clickMarker.visible = false;
        }
      } else {
        targetPoint = null;
        clickMarker.visible = false;
      }
    }

    // 走到電玩店或書店門口 2 公尺內顯示開門提示
    const distToArcade = player.position.distanceTo(ARCADE_DOOR_FRONT);
    const distToBook = player.position.distanceTo(BOOK_DOOR_FRONT);
    if (distToArcade <= 2.0) {
      promptText.textContent = '按 E 進入電玩店';
      promptText.classList.remove('hidden');
    } else if (distToBook <= 2.0) {
      promptText.textContent = '按 E 進入智慧書店';
      promptText.classList.remove('hidden');
    } else {
      promptText.classList.add('hidden');
    }

  } else if (state === 'ENTERING') {
    // 進店動畫：主角自動走進對應商店門裡
    isWalking = true;
    const targetInside = activeShop === 'ARCADE' ? ARCADE_DOOR_INSIDE : BOOK_DOOR_INSIDE;
    const dx = targetInside.x - player.position.x;
    const dz = targetInside.z - player.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.1) {
      player.rotation.y = Math.atan2(dx, dz);
      player.position.x += (dx / dist) * 3.2 * dt;
      player.position.z += (dz / dist) * 3.2 * dt;
    }

  } else if (state === 'EXITING') {
    // 出店動畫：先從門裡往外跑，接著跳一下並舉起雙手歡呼
    exitTimer += dt;
    if (exitTimer < 0.9) {
      isWalking = true;
      player.position.z += 3.6 * dt;
    } else {
      const jumpProgress = (exitTimer - 0.9) * Math.PI * 2.5;
      player.position.y = Math.max(0, Math.sin(jumpProgress) * 0.85);
      leftArmPivot.rotation.x = Math.PI * 0.85;
      rightArmPivot.rotation.x = Math.PI * 0.85;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    }
  }

  // 走路時手腳自然交叉擺動
  if (isWalking) {
    walkTime += dt * 11;
    const swingAngle = Math.sin(walkTime) * 0.65;
    leftArmPivot.rotation.x = swingAngle;
    rightArmPivot.rotation.x = -swingAngle;
    leftLegPivot.rotation.x = -swingAngle;
    rightLegPivot.rotation.x = swingAngle;
  } else if (state === 'ROAMING') {
    // 站立時手腳平滑回復垂直姿勢
    leftArmPivot.rotation.x *= 0.8;
    rightArmPivot.rotation.x *= 0.8;
    leftLegPivot.rotation.x *= 0.8;
    rightLegPivot.rotation.x *= 0.8;
  }

  // 第三人稱相機跟隨在主角身後上方
  const cameraOffset = new THREE.Vector3(0, 4.6, -7.2);
  cameraOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), player.rotation.y);
  const desiredCamPos = player.position.clone().add(cameraOffset);
  camera.position.lerp(desiredCamPos, Math.min(1, dt * 6));

  const lookTarget = player.position.clone().add(new THREE.Vector3(0, 1.5, 0));
  camera.lookAt(lookTarget);

  renderer.render(scene, camera);
}

// 視窗縮放時同步調整相機與畫面比例
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();