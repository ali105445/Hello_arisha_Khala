const VIDEO_URL = "https://drive.google.com/file/d/104VNhc-BfPDBSpIBAOJkBoShocNZ6ajY/view?usp=sharing";
const TILE_SIZE = 50;

let gameState = "LOADING"; 
let activeMission = 0;
let playerXP = 0;

const MISSIONS = [
    { id: 0, text: "ডানপাশের অদ্ভুত সাইনবোর্ডটি খুঁজে বের করুন।", target: "sign" },
    { id: 1, text: "উত্তর দিকের হারিয়ে যাওয়া আইটেমটি সংগ্রহ করুন।", target: "item" },
    { id: 2, text: "ব্রীজের ওপারে থাকা এনপিসিটির সাথে কথা বলুন।", target: "npc" },
    { id: 3, text: "সরাসরি ফাইনাল আইল্যান্ডে পৌঁছে যান!", target: "chest" }
];

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
let cw = canvas.width = window.innerWidth;
let ch = canvas.height = window.innerHeight;

window.addEventListener("resize", () => {
    cw = canvas.width = window.innerWidth;
    ch = canvas.height = window.innerHeight;
});

const camera = { x: 0, y: 0 };
const player = {
    x: 200, y: 800, width: 36, height: 36, speed: 4.5,
    color: "#ff3366", faceDir: 1,
    isMoving: false, walkTimer: 0
};

const mapWidth = 2000;
const mapHeight = 1600;

let walls = [];
let decorations = [];
let interactables = [];
let gates = [];

function buildWorld() {
    walls = [];
    decorations = [];
    interactables = [];
    gates = [];

    walls.push({ x: 0, y: 0, w: mapWidth, h: 20 }, { x: 0, y: mapHeight-20, w: mapWidth, h: 20 });
    walls.push({ x: 0, y: 0, w: 20, h: mapHeight }, { x: mapWidth-20, y: 0, w: 20, h: mapHeight });

    const paths = [
        {x: 100, y: 700, w: 600, h: 200},
        {x: 500, y: 100, w: 200, h: 700},
        {x: 500, y: 100, w: 1000, h: 300},
        {x: 1300, y: 200, w: 300, h: 1200},
        {x: 1300, y: 1200, w: 600, h: 300}
    ];

    let step = 40;
    for (let wx = 0; wx < mapWidth; wx += step) {
        for (let wy = 0; wy < mapHeight; wy += step) {
            let inPath = false;
            for (let p of paths) {
                if (wx + step > p.x && wx < p.x + p.w && wy + step > p.y && wy < p.y + p.h) {
                    inPath = true;
                    break;
                }
            }
            if (!inPath) {
                walls.push({ x: wx, y: wy, w: step, h: step });
            }
        }
    }

    for(let i=0; i<120; i++) {
        let tx = Math.random() * mapWidth;
        let ty = Math.random() * mapHeight;
        if(!isInsidePlayablePath(tx, ty)) {
            decorations.push({ x: tx, y: ty, type: "tree", size: Math.random() * 15 + 25 });
        }
    }

    interactables.push({ id: "sign", x: 600, y: 800, w: 40, h: 40, type: "sign", label: "অদ্ভুত সাইনবোর্ড", color: "#8B4513" });
    interactables.push({ id: "item", x: 600, y: 200, w: 35, h: 35, type: "item", label: "হারিয়ে যাওয়া বস্তু", color: "#00ccff" });
    interactables.push({ id: "npc", x: 1400, y: 300, w: 40, h: 40, type: "npc", label: "বন্ধুত্বপূর্ণ এনপিসি", color: "#00ff66" });
    interactables.push({ id: "chest", x: 1700, y: 1300, w: 55, h: 45, type: "chest", label: "সিক্রেট চেস্ট", color: "#ffcc00" });

    gates.push({ id: "gate1", reqMission: 1, x: 500, y: 650, w: 200, h: 40, color: "#ff3333", animProgress: 0 }); 
    gates.push({ id: "gate2", reqMission: 2, x: 880, y: 100, w: 40, h: 300, color: "#ff3333", animProgress: 0 }); 
    gates.push({ id: "gate3", reqMission: 3, x: 1300, y: 580, w: 300, h: 40, color: "#ff3333", animProgress: 0 }); 
}

function isInsidePlayablePath(x, y) {
    const paths = [
        {x: 100, y: 700, w: 600, h: 200},
        {x: 500, y: 100, w: 200, h: 700},
        {x: 500, y: 100, w: 1000, h: 300},
        {x: 1300, y: 200, w: 300, h: 1200},
        {x: 1300, y: 1200, w: 600, h: 300}
    ];
    for(let p of paths) {
        if(x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h) return true;
    }
    return false;
}

const keys = { w: false, a: false, s: false, d: false };
let joystick = { dx: 0, dy: 0, active: false };
let interactRequested = false;

window.addEventListener("keydown", (e) => {
    let k = e.key.toLowerCase();
    if(k === "w" || k === "arrowup") keys.w = true;
    if(k === "s" || k === "arrowdown") keys.s = true;
    if(k === "a" || k === "arrowleft") keys.a = true;
    if(k === "d" || k === "arrowright") keys.d = true;
    
    if(k === "e") {
        if(gameState === "PLAY") interactRequested = true;
    }
    if(k === " ") {
        if(gameState === "DIALOGUE") advanceDialogue();
    }
});

window.addEventListener("keyup", (e) => {
    let k = e.key.toLowerCase();
    if(k === "w" || k === "arrowup") keys.w = false;
    if(k === "s" || k === "arrowdown") keys.s = false;
    if(k === "a" || k === "arrowleft") keys.a = false;
    if(k === "d" || k === "arrowright") keys.d = false;
});

const joyZone = document.getElementById("joystick-zone");
const joyStick = document.getElementById("joystick-stick");
let touchId = null;
let joyCenter = { x: 0, y: 0 };

joyZone.addEventListener("touchstart", (e) => {
    e.preventDefault();
    if(touchId === null) {
        let touch = e.changedTouches[0];
        touchId = touch.identifier;
        let rect = joyZone.getBoundingClientRect();
        joyCenter = { x: rect.left + rect.width/2, y: rect.top + rect.height/2 };
        joystick.active = true;
        updateJoystickPosition(touch);
    }
}, {passive: false});

joyZone.addEventListener("touchmove", (e) => {
    e.preventDefault();
    for(let i=0; i<e.changedTouches.length; i++) {
        let touch = e.changedTouches[i];
        if(touch.identifier === touchId) {
            updateJoystickPosition(touch);
        }
    }
}, {passive: false});

function endTouchJoystick(e) {
    for(let i=0; i<e.changedTouches.length; i++) {
        if(e.changedTouches[i].identifier === touchId) {
            touchId = null;
            joystick.active = false;
            joystick.dx = 0;
            joystick.dy = 0;
            joyStick.style.transform = `translate(0px, 0px)`;
        }
    }
}

joyZone.addEventListener("touchend", endTouchJoystick);
joyZone.addEventListener("touchcancel", endTouchJoystick);

function updateJoystickPosition(touch) {
    let dx = touch.clientX - joyCenter.x;
    let dy = touch.clientY - joyCenter.y;
    let dist = Math.sqrt(dx*dx + dy*dy);
    let maxDist = 45;

    if(dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
    }
    
    joyStick.style.transform = `translate(${dx}px, ${dy}px)`;
    joystick.dx = dx / maxDist;
    joystick.dy = dy / maxDist;
}

// User-friendly interaction handler for both mobile button and prompt overlay click/tap
const triggerInteraction = () => {
    if(gameState === "PLAY") {
        interactRequested = true;
    } else if(gameState === "DIALOGUE") {
        advanceDialogue();
    }
};

document.getElementById("mobile-interact-btn").addEventListener("touchstart", (e) => {
    e.preventDefault();
    triggerInteraction();
});

document.getElementById("action-prompt").addEventListener("click", (e) => {
    e.preventDefault();
    triggerInteraction();
});

document.getElementById("dialogue-next").addEventListener("click", () => {
    advanceDialogue();
});

function update() {
    if(gameState !== "PLAY") return;

    for(let g of gates) {
        if(activeMission >= g.reqMission) {
            if(g.animProgress < 1) {
                g.animProgress += 0.05; 
            }
        }
    }

    let dx = 0;
    let dy = 0;

    if(keys.w) dy -= 1;
    if(keys.s) dy += 1;
    if(keys.a) dx -= 1;
    if(keys.d) dx += 1;

    if(joystick.active) {
        dx = joystick.dx;
        dy = joystick.dy;
    }

    let length = Math.sqrt(dx*dx + dy*dy);
    if(length > 1) { dx /= length; dy /= length; }

    player.isMoving = (length > 0.1);
    if(player.isMoving) {
        if(dx > 0) player.faceDir = 1;
        if(dx < 0) player.faceDir = -1;
        player.walkTimer += 0.15;
    } else {
        player.walkTimer = 0;
    }

    let nextX = player.x + dx * player.speed;
    let nextY = player.y + dy * player.speed;

    let activeColliders = [
        ...walls, 
        ...gates.filter(g => activeMission < g.reqMission || g.animProgress < 1)
    ];

    let canMoveX = true;
    let canMoveY = true;

    for(let c of activeColliders) {
        if(checkRectCollision(nextX, player.y, player.width, player.height, c.x, c.y, c.w, c.h)) canMoveX = false;
        if(checkRectCollision(player.x, nextY, player.width, player.height, c.x, c.y, c.w, c.h)) canMoveY = false;
    }

    if(canMoveX) player.x = nextX;
    if(canMoveY) player.y = nextY;

    camera.x = player.x - cw / 2 + player.width / 2;
    camera.y = player.y - ch / 2 + player.height / 2;
    
    camera.x = Math.max(0, Math.min(camera.x, mapWidth - cw));
    camera.y = Math.max(0, Math.min(camera.y, mapHeight - ch));

    checkInteractions();
}

function checkRectCollision(x1, y1, w1, h1, x2, y2, w2, h2) {
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
}

function checkInteractions() {
    let nearest = null;
    let minDist = 80;

    for(let obj of interactables) {
        let cx1 = player.x + player.width/2;
        let cy1 = player.y + player.height/2;
        let cx2 = obj.x + obj.w/2;
        let cy2 = obj.y + obj.h/2;
        let dist = Math.sqrt(Math.pow(cx2 - cx1, 2) + Math.pow(cy2 - cy1, 2));

        if(dist < minDist) {
            nearest = obj;
            break;
        }
    }

    const prompt = document.getElementById("action-prompt");
    if(nearest) {
        prompt.classList.remove("hidden");
        
        if(interactRequested) {
            handleInteraction(nearest);
            interactRequested = false;
        }
    } else {
        prompt.classList.add("hidden");
    }
}

let dialogueQueue = [];
function handleInteraction(obj) {
    if (gameState === "DIALOGUE") return;

    switch(obj.id) {
        case "sign":
            if(activeMission === 0) {
                completeMission("সাইনবোর্ডটি পড়া হয়েছে!", 100);
                showDialogue("Message", ["খালা, আগে মিশনগুলো কমপ্লিট করেন।", "আপনার কাজ শুধু লেখাগুলো পড়া।","ওকে, এখন পরবর্তী বাটনে ক্লিক করেন। তারপর দেখবেন, আপনার সামনে যাওয়ার রাস্তা ক্লিয়ার।"]);
            } else {
                showDialogue("Message", ["সাইনবোর্ডে লেখা: 'সামনের দিকে এগিয়ে যাও টিমমেট।'"]);
            }
            break;

        case "item":
            if(activeMission === 1) {
                completeMission("আইটেমটি সফলভাবে সংগ্রহ করেছেন!", 250);
                showDialogue("Oi", ["বেডি, টিকটক ছেড়ে দেন।", "টিকটক ভালো না, এগুলো চাপরিদের কাজ।","খালা, এখন পরবর্তী বাটনে ক্লিক করেন।"]);
            } else {
                showDialogue("Bedi", ["এখানে আর কিছু নেই।"]);
            }
            break;

        case "npc":
            if(activeMission === 2) {
                completeMission("এনপিসির সাথে কথা বলা সম্পন্ন!", 500);
                showDialogue("Nihad vaiya...", [
                    "বেডি, বেশি বেশি পানি পান করেন", 
                    "আর রাতে ঘুমাবেন বেশি বেশি।",
                    "শেষ মাথার গেটটা এখন আপনার জন্য জন্য খুলে দিলাম। শুভকামনা!"
                ]);
            } else {
                showDialogue("Police", ["সামনের দিকে এগিয়ে যাও। শেষ প্রান্তে চাপরি নিহাদ অপেক্ষা করছে!"]);
            }
            break;

        case "chest":
            if(activeMission === 3) {
                document.getElementById("action-prompt").classList.add("hidden");
                gameState = "END";
                document.getElementById("final-screen").classList.remove("hidden");
            } else {
                showDialogue("সিস্টেম", ["এটি লক করা আছে। আগে আগের মিশনগুলো শেষ করুন।"]);
            }
            break;
    }
}

function completeMission(toastMsg, xp) {
    activeMission++;
    playerXP += xp;
    
    document.getElementById("xp-text").innerText = playerXP;
    document.getElementById("xp-fill").style.width = Math.min(100, (playerXP/1000)*100) + "%";
    
    if(activeMission < MISSIONS.length) {
        document.getElementById("objective-text").innerText = MISSIONS[activeMission].text;
    } else {
        document.getElementById("objective-text").innerText = "খালা, এবার দেখেন।";
    }

    const toast = document.getElementById("toast-notification");
    toast.innerText = toastMsg + ` (+${xp} XP)`;
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 3000);
}

function showDialogue(speaker, lines) {
    gameState = "DIALOGUE";
    dialogueQueue = lines;
    document.getElementById("action-prompt").classList.add("hidden");
    
    document.getElementById("dialogue-speaker").innerText = speaker;
    document.getElementById("dialogue-text").innerText = dialogueQueue.shift();
    document.getElementById("dialogue-box").classList.remove("hidden");
}

function advanceDialogue() {
    if(dialogueQueue.length > 0) {
        document.getElementById("dialogue-text").innerText = dialogueQueue.shift();
    } else {
        document.getElementById("dialogue-box").classList.add("hidden");
        gameState = "PLAY";
    }
}

function draw() {
    ctx.fillStyle = "#3a5a40"; 
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    ctx.strokeStyle = "rgba(0,0,0,0.08)";
    for(let i=0; i<mapWidth; i+=TILE_SIZE) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, mapHeight); ctx.stroke();
    }
    for(let i=0; i<mapHeight; i+=TILE_SIZE) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(mapWidth, i); ctx.stroke();
    }

    ctx.fillStyle = "#588157"; 
    ctx.fillRect(100, 700, 600, 200);
    ctx.fillRect(500, 100, 200, 700);
    ctx.fillRect(500, 100, 1000, 300);
    ctx.fillRect(1300, 200, 300, 1200);
    
    ctx.fillStyle = "#a3b18a"; 
    ctx.fillRect(1300, 1200, 600, 300);

    for(let g of gates) {
        if(g.animProgress < 1) {
            let currentW = g.w * (1 - g.animProgress);
            let currentH = g.h * (1 - g.animProgress);
            let offsetX = (g.w - currentW) / 2;
            let offsetY = (g.h - currentH) / 2;

            ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
            ctx.fillRect(g.x-4, g.y-4, g.w+8, g.h+8);

            ctx.fillStyle = g.color;
            ctx.fillRect(g.x + offsetX, g.y + offsetY, currentW, currentH);

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(g.x + g.w/2 - 15, g.y + g.h/2 - 4, 30, 8);
        }
    }

    for(let obj of interactables) {
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.ellipse(obj.x + obj.w/2, obj.y + obj.h + 4, obj.w/1.5, 8, 0, 0, Math.PI*2);
        ctx.fill();

        let pulse = 1 + Math.sin(Date.now() / 200) * 0.15;
        let drawW = obj.w * pulse;
        let drawH = obj.h * pulse;
        let xOffset = (obj.w - drawW) / 2;
        let yOffset = (obj.h - drawH) / 2;

        if(obj.id === "chest") {
            ctx.shadowColor = obj.color;
            ctx.shadowBlur = 15;
        }
        
        ctx.fillStyle = obj.color;
        if(obj.type === "item" || obj.type === "npc") {
            ctx.beginPath();
            let yFloat = Math.sin(Date.now()/300) * 5;
            ctx.arc(obj.x + obj.w/2, obj.y + obj.h/2 + yFloat, (obj.w/2) * pulse, 0, Math.PI*2);
            ctx.fill();
        } else {
            ctx.fillRect(obj.x + xOffset, obj.y + yOffset, drawW, drawH);
        }
        ctx.shadowBlur = 0; 

        let floatY = Math.sin(Date.now() / 150) * 6;
        ctx.fillStyle = "#ffcc00";
        ctx.beginPath();
        let arrowX = obj.x + obj.w / 2;
        let arrowY = obj.y - 15 + floatY;
        ctx.moveTo(arrowX, arrowY);
        ctx.lineTo(arrowX - 8, arrowY - 12);
        ctx.lineTo(arrowX + 8, arrowY - 12);
        ctx.closePath();
        ctx.fill();

        ctx.font = "bold 12px 'Hind Siliguri', sans-serif";
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.shadowColor = "black";
        ctx.shadowBlur = 4;
        ctx.fillText("! Click / Tap", arrowX, arrowY - 16);
        ctx.shadowBlur = 0;
    }

    drawPlayer();

    for(let t of decorations) {
        ctx.fillStyle = "#5c4033";
        ctx.fillRect(t.x - 4, t.y, 8, 18);
        ctx.fillStyle = "#2d6a4f";
        ctx.beginPath();
        ctx.arc(t.x, t.y - 8, t.size, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = "#40916c";
        ctx.beginPath();
        ctx.arc(t.x - 4, t.y - 12, t.size * 0.65, 0, Math.PI*2);
        ctx.fill();
    }

    ctx.restore();
}

function drawPlayer() {
    ctx.save();
    ctx.translate(player.x + player.width/2, player.y + player.height/2);
    
    let yBob = player.isMoving ? Math.sin(player.walkTimer) * 3 : Math.sin(Date.now()/300) * 1.5;
    
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(0, player.height/2 + 4, 16, 6, 0, 0, Math.PI*2);
    ctx.fill();

    ctx.scale(player.faceDir, 1);

    ctx.fillStyle = player.color;
    ctx.beginPath();
    ctx.roundRect(-13, -8 + yBob, 26, 22, 6);
    ctx.fill();

    ctx.fillStyle = "#ffcc00";
    ctx.beginPath();
    ctx.arc(0, -20 + yBob, 13, 0, Math.PI*2);
    ctx.fill();

    ctx.fillStyle = "#333";
    ctx.fillRect(2, -24 + yBob, 8, 5);

    let armSwing = player.isMoving ? Math.sin(player.walkTimer) * 8 : 0;
    ctx.fillStyle = player.color;
    ctx.beginPath(); ctx.roundRect(-17, -8 + yBob, 6, 12, 3); ctx.fill(); 
    ctx.beginPath(); ctx.roundRect(11 + armSwing, -8 + yBob, 6, 12, 3); ctx.fill();

    ctx.restore();
}

function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

function init() {
    buildWorld();
    
    let progress = 0;
    const fill = document.getElementById("progress-fill");
    const loadInt = setInterval(() => {
        progress += Math.random() * 20;
        if(progress > 100) progress = 100;
        fill.style.width = progress + "%";
        
        if(progress === 100) {
            clearInterval(loadInt);
            setTimeout(() => {
                document.getElementById("loading-screen").classList.add("hidden");
                document.getElementById("start-screen").classList.remove("hidden");
            }, 400);
        }
    }, 150);

    document.getElementById("start-btn").addEventListener("click", () => {
        document.getElementById("start-screen").classList.add("hidden");
        document.getElementById("game-ui").classList.remove("hidden");
        
        if('ontouchstart' in window || navigator.maxTouchPoints > 0) {
            document.getElementById("mobile-controls").classList.remove("hidden");
        }
        
        document.getElementById("objective-text").innerText = MISSIONS[0].text;
        gameState = "PLAY";
        
        setTimeout(() => {
            showDialogue("Message", [
                "স্বাগতম বেড়ি আপনাকে।",
                "আপনার লক্ষ্য খুবই সহজ।",
                "ম্যাপটি ঘুরে দেখুন।",
                "দেখেন, আমাকেও চাপরি বানিয়ে ফেলছেন।",
                "শেষে গেলে বুঝতে পারবেন।"
            ]);
        }, 400);
    });

    document.getElementById("watch-video-btn").addEventListener("click", () => {
        window.open(VIDEO_URL, "_blank");
    });

    requestAnimationFrame(gameLoop);
}

init();