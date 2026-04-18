var canvas, ctx;
var lastTime;
var gameState = "START";

// Game State Variables
var score = 0;
var lives = 3;
var enemies = [];
var projectiles = [];
var enemySpawnTimer = 0;
var keys = { up: false, down: false, left: false, right: false, action: false, space: false };

// Wave Management
var currentWave = 1;
var enemiesToSpawn = 0; // NEW: Added missing declaration
var waveActive = false;
var waveTimer = 3000; 

var waveData = [
    { name: "The Spider Nest", count: 5, speed: 2, sprite: 'enemy_spider' },
    { name: "Ninja Ambush", count: 10, speed: 3, sprite: 'enemy_ninja' },
    { name: "The Red Guard", count: 15, speed: 2.5, sprite: 'enemy_red' },
];

// --- Asset Loader ---
var images = {};
var imagesLoaded = 0;
var totalImages = 12;

function loadImage(name, src) {
    var img = new Image();
    img.onload = function() {
        imagesLoaded++;
        if(imagesLoaded === totalImages) {
            lastTime = Date.now();
            gameLoop(); 
        }
    };
    img.src = src;
    images[name] = img;
}

// --- The World Objects ---
var environment = [
    { type: 'tree', x: 150, y: 150, width: 64, height: 64 }, 
    { type: 'tree', x: 550, y: 250, width: 64, height: 64 },
    { type: 'tree', x: 300, y: 400, width: 64, height: 64 },
    { type: 'chest', x: 400, y: 100, width: 32, height: 32, open: false }
];

function isColliding(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

// --- Player Object ---
var player = {
    x: 400,
    y: 300,
    speed: 4,
    width: 32,
    height: 32,
    facing: 'down',
    frame: 1,
    frameTimer: 0,
    isMounted: false,
    
    update: function(dt) {
        var isMoving = false;
        var nextX = this.x;
        var nextY = this.y;

        if(keys.left) { nextX -= this.speed; this.facing = 'left'; isMoving = true; }
        if(keys.right) { nextX += this.speed; this.facing = 'right'; isMoving = true; }
        if(keys.up) { nextY -= this.speed; this.facing = 'up'; isMoving = true; }
        if(keys.down) { nextY += this.speed; this.facing = 'down'; isMoving = true; }

        if(nextX < 0) nextX = 0;
        if(nextX > canvas.width - this.width) nextX = canvas.width - this.width;
        if(nextY < 0) nextY = 0;
        if(nextY > canvas.height - this.height) nextY = canvas.height - this.height;

        var hitObstacle = false;
        var futurePlayer = { x: nextX, y: nextY, width: this.width, height: this.height };

        for(var i = 0; i < environment.length; i++) {
            if (isColliding(futurePlayer, environment[i])) {
                hitObstacle = true;
                break; 
            }
        }

        if (!hitObstacle) {
            this.x = nextX;
            this.y = nextY;
        }

        if(isMoving && !hitObstacle) {
            this.frameTimer += dt;
            if(this.frameTimer > 150) { 
                this.frame = (this.frame + 1) % 3;
                this.frameTimer = 0;
            }
        } else {
            this.frame = 1; 
        }

        if (keys.action) {
            for (var i = 0; i < environment.length; i++) {
                var obj = environment[i];
                if (obj.type === 'chest' && obj.open === false) {
                    var pCenterX = this.x + (this.width / 2);
                    var pCenterY = this.y + (this.height / 2);
                    var objCenterX = obj.x + (obj.width / 2);
                    var objCenterY = obj.y + (obj.height / 2);
                    var distance = Math.sqrt(Math.pow(pCenterX - objCenterX, 2) + Math.pow(pCenterY - objCenterY, 2));
                    
                    if (distance < 50) {
                        obj.open = true;      
                        score += 1000;        
                    }
                }
            }
            keys.action = false; 
        }
    },
    
    draw: function(ctx) {
        var headRow = (this.facing === 'up') ? 0 : (this.facing === 'left') ? 1 : (this.facing === 'down') ? 2 : 3;
        var bodyRow = (this.facing === 'down') ? 0 : (this.facing === 'left') ? 1 : (this.facing === 'right') ? 2 : 3;
        var col = this.frame;
        var headYOffset = (this.frame !== 1) ? -2 : 0; 

        if (this.isMounted) {
            var rImg = images['ride'];
            // We use a larger 64x96 slice to ensure the whole horse height is captured
            var sW = 64, sH = 64; 
            var dW = 50, dH = 50; 
            
            var sx = 0, sy = 0;
            var dX = this.x - 10, dY = this.y - 15;
            var flipCanvas = false;

            if (this.facing === 'up') {
                sx = 0; sy = 0;
            } else if (this.facing === 'down') {
                sx = 64; sy = 0;
            } else if (this.facing === 'left') {
                sx = 0; sy = 64;
            } else if (this.facing === 'right') {
                sx = 0; sy = 64;
                flipCanvas = true;
            }

            ctx.save(); 
            if (flipCanvas) {
                ctx.translate(dX + dW/2, dY + dH/2);
                ctx.scale(-1, 1);
                ctx.drawImage(rImg, sx, sy, sW, sH, -dW/2, -dH/2, dW, dH);
            } else {
                ctx.drawImage(rImg, sx, sy, sW, sH, dX, dY, dW, dH);
            }
            ctx.restore(); 

            // Sit the player deeper in the saddle
            var saddleY = -14; 
            ctx.drawImage(images['body'], col * 32, bodyRow * 32, 32, 32, this.x, this.y + saddleY, 32, 32);
            ctx.drawImage(images['head'], 0, headRow * 32, 32, 32, this.x, this.y - 12 + headYOffset + saddleY, 32, 32);
        } else {
            ctx.drawImage(images['body'], col * 32, bodyRow * 32, 32, 32, this.x, this.y, 32, 32);
            ctx.drawImage(images['head'], 0, headRow * 32, 32, 32, this.x, this.y - 12 + headYOffset, 32, 32);
        }
    }
};

// --- Game Reset Function ---
function resetGame() {
    score = 0;
    lives = 3;
    enemies = [];
    projectiles = [];
    player.x = 400;
    player.y = 300;
    player.isMounted = false;
    player.speed = 4;
    currentWave = 1; // NEW: Reset waves
    waveActive = false;
    waveTimer = 3000;
    
    for(var i=0; i < environment.length; i++) {
        if(environment[i].type === 'chest') environment[i].open = false;
    }
}

// --- Wave Control Functions ---
function startNextWave() {
    if (currentWave > waveData.length) {
        gameState = "VICTORY";
        return;
    }
    enemiesToSpawn = waveData[currentWave - 1].count;
    waveActive = true;
}

function updateWave(dt) {
    if (!waveActive) {
        waveTimer -= dt;
        if (waveTimer <= 0) {
            startNextWave();
        }
        return;
    }

    enemySpawnTimer += dt;
    if (enemySpawnTimer > 1500 && enemiesToSpawn > 0) {
        var config = waveData[currentWave - 1];
        enemies.push({
            x: canvas.width + 32,
            y: Math.random() * (canvas.height - 100) + 50,
            speed: config.speed,
			sprite: config.sprite, // Remembers which image to use!
            width: 32,
            height: 32,
            frame: 0,
            frameTimer: 0
        });
        enemiesToSpawn--;
        enemySpawnTimer = 0;
    }

    if (enemiesToSpawn === 0 && enemies.length === 0) {
        waveActive = false;
        waveTimer = 3000;
        currentWave++;
    }
}

// --- The UI Drawing Functions ---
function drawStartScreen() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var ptrn = ctx.createPattern(images['bg'], 'repeat');
    ctx.fillStyle = ptrn;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillRect(0, 200, canvas.width, 200);
    ctx.fillStyle = "white";
    ctx.font = "bold 64px Arial";
    ctx.textAlign = "center";
    ctx.fillText("RPG ADVENTURE", canvas.width / 2, 280);
    if (Math.floor(Date.now() / 500) % 2 === 0) {
        ctx.fillStyle = "yellow";
        ctx.font = "24px Arial";
        ctx.fillText("- PRESS SPACE TO START -", canvas.width / 2, 350);
    }
}

function drawGameOverScreen() {
    ctx.fillStyle = "rgba(150, 0, 0, 0.5)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "white";
    ctx.font = "bold 64px Arial";
    ctx.textAlign = "center";
    ctx.fillText("GAME OVER", canvas.width / 2, 280);
    ctx.fillStyle = "yellow";
    ctx.font = "24px Arial";
    ctx.fillText("- PRESS SPACE TO RESTART -", canvas.width / 2, 350);
}

function drawHUD() {
    // Single clean UI Box
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillRect(10, 10, 260, 100);

    ctx.fillStyle = "white";
    ctx.font = "bold 20px Arial";
    ctx.textAlign = "left";
    ctx.fillText("Score: " + score, 25, 40);

    // Wave status
    if (waveActive) {
        var wave = waveData[currentWave - 1];
        ctx.fillStyle = "yellow";
        ctx.fillText("WAVE " + currentWave + ": " + wave.name, 25, 65);
    } else if (gameState === "PLAYING") {
        ctx.fillStyle = "lime";
        ctx.fillText("NEXT WAVE IN: " + Math.ceil(waveTimer / 1000) + "s", 25, 65);
    }

    // Health Hearts
    ctx.fillStyle = "#ff3366";
    for(var i = 0; i < lives; i++) {
        var x = 35 + (i * 35); var y = 80;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.bezierCurveTo(x, y - 10, x - 15, y - 10, x - 15, y + 5);
        ctx.bezierCurveTo(x - 15, y + 15, x, y + 25, x, y + 30);
        ctx.bezierCurveTo(x, y + 25, x + 15, y + 15, x + 15, y + 5);
        ctx.bezierCurveTo(x + 15, y - 10, x, y - 10, x, y);
        ctx.fill();
    }
}

function gameLoop() {
    var now = Date.now();
    var dt = now - lastTime;
    lastTime = now;

    if(gameState === "START") {
        drawStartScreen();
        if (keys.space) {
            resetGame();
            gameState = "PLAYING";
            keys.space = false;
        }
        requestAnimationFrame(gameLoop);
        return;
    }

    if(gameState === "GAMEOVER") {
        drawGameOverScreen();
        if (keys.space) {
            resetGame();
            gameState = "PLAYING";
            keys.space = false;
        }
        requestAnimationFrame(gameLoop);
        return; 
    }

    if(gameState === "PLAYING") {
        player.update(dt);
        updateWave(dt); // NEW: Actually run the wave logic!

        for (var i = projectiles.length - 1; i >= 0; i--) {
            var p = projectiles[i];
            p.x += (p.facing === 'right') ? p.speed : (p.facing === 'left') ? -p.speed : 0;
            p.y += (p.facing === 'down') ? p.speed : (p.facing === 'up') ? -p.speed : 0;
            if (p.x < 0 || p.x > canvas.width || p.y < 0 || p.y > canvas.height) projectiles.splice(i, 1);
        }

        for (var i = enemies.length - 1; i >= 0; i--) {
            var e = enemies[i];
            e.x -= e.speed; 
			// If the enemy walks off the left side, remove them so the wave can finish!
        if (e.x < -50) {
            enemies.splice(i, 1);
            continue; 
        }
            e.frameTimer += dt;
            if(e.frameTimer > 150) { e.frame = (e.frame + 1) % 3; e.frameTimer = 0; }

            if (isColliding(player, e)) {
                enemies.splice(i, 1); 
                lives--;
                if (lives <= 0) gameState = "GAMEOVER";
                continue;
            }

            for (var j = projectiles.length - 1; j >= 0; j--) {
                if (isColliding(projectiles[j], e)) {
                    enemies.splice(i, 1); 
                    projectiles.splice(j, 1);
                    score += 50;          
                    break;
                }
            }
        }
    }

    draw(); 
    drawHUD();
    requestAnimationFrame(gameLoop);
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 1. Background
    var ptrn = ctx.createPattern(images['bg'], 'repeat');
    ctx.fillStyle = ptrn;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Environment
    for (var i = 0; i < environment.length; i++) {
        var obj = environment[i];
        if (obj.type === 'tree') ctx.drawImage(images['tree'], obj.x, obj.y, obj.width, obj.height);
        else if (obj.type === 'chest') ctx.drawImage(obj.open ? images['chestopen'] : images['chest'], obj.x, obj.y, obj.width, obj.height);
    }

    // 3. Enemies
    for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        // Ensure e.sprite exists, fallback to 'enemy_spider'
        var spriteImg = images[e.sprite] || images['enemy_spider'];
        ctx.drawImage(spriteImg, e.frame * 32, 32, 32, 32, e.x, e.y, 32, 32);
    }

    // 4. Player
    player.draw(ctx);

// 5. Draw Projectiles (Always Gold Arrows)
    for (var i = 0; i < projectiles.length; i++) {
        var p = projectiles[i];
        
        // Coordinates for the Gold Arrows at the bottom of sprites.png
        var sx = 0; 
        var sy = (p.facing === 'up' || p.facing === 'down') ? 352 : 320; 
        
        // If your sheet has them in a different order, we swap 320 and 352
        if (p.facing === 'up' || p.facing === 'down') {
            sx = 0; sy = 320; // Vertical Arrow
        } else {
            sx = 0; sy = 288; // Horizontal Arrow
        }

        ctx.save();
        ctx.translate(p.x + 12, p.y + 12);
        
        // Flip logic so arrows point the right way
        if (p.facing === 'left') ctx.scale(-1, 1);
        if (p.facing === 'down') ctx.scale(1, -1);
        
        ctx.drawImage(images['sprites'], sx, sy, 32, 32, -12, -12, 24, 24);
        ctx.restore();
    }
}

window.onload = function() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');

    loadImage('bg', 'images/bg.png');
    loadImage('body', 'images/body0.png');
    loadImage('head', 'images/head0.png');
    loadImage('tree', 'images/tree.png');
    loadImage('chest', 'images/chest.png');
    loadImage('chestopen', 'images/chestopen.png');
    loadImage('enemy_spider', 'images/baddytest.png'); 
	loadImage('enemy_ninja', 'images/baddyninja.png');   // The Ninja
    loadImage('enemy_red', 'images/baddyred.png');
    loadImage('sword', 'images/sword0.png');
    loadImage('ride', 'images/ride.png');
    loadImage('sprites', 'images/sprites.png'); // Actually load the spritesheet!

    window.addEventListener('keydown', function(e) {
        if([37, 38, 39, 40, 32, 77].indexOf(e.keyCode) > -1) e.preventDefault();
        if(e.keyCode === 37) keys.left = true;
        if(e.keyCode === 38) keys.up = true;
        if(e.keyCode === 39) keys.right = true;
        if(e.keyCode === 40) keys.down = true;
        if(e.keyCode === 69) keys.action = true; 
        
        if(e.keyCode === 32) {
            keys.space = true; // FIXED: Sets the space key to true so the game starts
            if (gameState === "PLAYING") {
                projectiles.push({
                    x: player.x + 8, y: player.y + 8, width: 16, height: 16, speed: 7, facing: player.facing, type: 'arrow'
                });
            }
        }
        if(e.keyCode === 77) {
            player.isMounted = !player.isMounted; 
            player.speed = player.isMounted ? 8 : 4; 
        }
    }, { passive: false });

    window.addEventListener('keyup', function(e) {
        if(e.keyCode === 37) keys.left = false;
        if(e.keyCode === 38) keys.up = false;
        if(e.keyCode === 39) keys.right = false;
        if(e.keyCode === 40) keys.down = false;
        if(e.keyCode === 69) keys.action = false; 
        if(e.keyCode === 32) keys.space = false;
    });
};