//main grid class. stores world state
class Grid {

    constructor(width, height, defaultvalue = 0) {
        this.width = width;
        this.height = height;
        this.cells = Array.from({length: height}, () => Array.from({length: width}, () => defaultvalue));
    }
    
    generate(){
        for (let i = 0; i < this.height; i++){
            for (let j = 0; j < this.width; j++){
                this.cells[i][j] = getRandomInt(3);
        }}
    }
}

//400x240 at 40px per tile = 10x6 tiles on screen
//general variables
const DISPLAYWIDTH = 400; //width of canvas in px
const DISPLAYHEIGHT = 240; //height of canvas in px
const TILESIZE = 40; //in pixels
const FLOORWIDTH = 10; //width of floor in tiles
const FLOORHEIGHT = 6; //height of floor in tiles
let lastTime = 0;
let grid = new Grid(FLOORWIDTH, FLOORHEIGHT);
let sprites = [];
const SPR_FILENAME = "https://app.bsd.education/res/2701263f-92d4-4132-9ef5-541d77d844f9/texmap6.png";
let redrawBackground = true;
let score = -1;
const HIT_RANGE = 10;
let failsafe = 0;

let gamestate = 2; //0 = running, 1 = dead, 2 = titlescreen

const Character = {
    x: 0,
    y: 0,
    xtarget: 0,
    ytarget: 0,
    damping: 20,
    moving: false,
    sprites: [null, null, null],
    currentsprite: 0,
    anim: 0,
    animdelay: 0.2
};

const Enemy = {
    x: 0,
    y: 0,
    cooldown: 10,
    sprites: [null, null],
    currentsprite: 0,
    anim: 0,
    animdelay: 0.1,
    timeSinceBall: 0,
    ballDelay: 0.1,
    vx: 0,
    vy: 0,
    minspeed: 20,
    speedvariation: 40
};

const StartBTN = {
    sprite: null,
    x: 0,
    y: 0,
    w: 120,
    h: 40
};

const Healthbar = {
    max: 3,
    current: 3,
    gap: -8, 
    sprite: null
};

const FIRE_V = 20;
const FIRE_V_VARIATION = 60;
let Fireballs = [];
function Fireball(x, y){
    newFireball = {
        sprites: [sprites[10], sprites[11]],
        currentsprite: 0,
        animdelay: Math.random()*0.5 + 0.1,
        anim: 0,
        x: x,
        y: y,
        vx: 0,
        vy: 0,
        active: true
    };
    Fireballs.push(newFireball);
    return newFireball;
}

const KIND_V = 40;
const KIND_V_VARIATION = 40;
let time_since_last_kind = 0;
const KIND_DELAY = 0.8;
let Kindballs = [];
function Kindball(x,y) {
    newKindball = {
        sprites: [sprites[9], sprites[12]],
        currentsprite: 0,
        animdelay: 0.1,
        anim: 0,
        x: x,
        y: y,
        vx: 0,
        vy: 0,        
        active: true
    };
    Kindballs.push(newKindball);
    return newKindball;
}

//----------------------------------------------------
//START INITIALIZATION
var c_1 = document.getElementById("canvFloor");
var ctx_1 = c_1.getContext("2d");
ctx_1.imageSmoothingEnabled = false;

var c_2 = document.getElementById("canvEntities");
var ctx_2 = c_2.getContext("2d");
ctx_2.imageSmoothingEnabled = false;

var c_3 = document.getElementById("canvInterface");
var ctx_3 = c_3.getContext("2d");
ctx_3.imageSmoothingEnabled = false;

c_3.addEventListener("pointerdown", (event) => {
  const rect = c_3.getBoundingClientRect();
  const scaleX = c_3.width / rect.width;
  const scaleY = c_3.height / rect.height;
    
   clickedHere((event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY);
});


ctx_1.fillStyle = "#ffbfff";
ctx_1.fillRect(0,0,DISPLAYWIDTH,DISPLAYHEIGHT);

grid.generate();

//load sprite image
const image = new Image();
image.onload = () => {//call this stuff when image gets loaded
    Promise.all([
        createImageBitmap(image, 0, 0, 40, 40), //SPACE1 0 
        createImageBitmap(image, 40, 0, 40, 40), //SPACE2 1
        createImageBitmap(image, 80, 0, 40, 40), //SPACE3 2
        createImageBitmap(image, 0, 40, 40, 40), //PLAYER1 3
        createImageBitmap(image, 40, 40, 40, 40), //PLAYER2 4
        createImageBitmap(image, 80, 40, 40, 40), //PLAYERHURT 5
        createImageBitmap(image, 0, 80, 120, 40), //PLAYBUTTON 6
        createImageBitmap(image, 0, 120, 40, 40), //ENEMY1 7
        createImageBitmap(image, 40, 120, 40, 40), //ENEMY2 8
        createImageBitmap(image, 80, 120, 40, 40), //GREEN1 9
        createImageBitmap(image, 0, 160, 40, 40), //FIRE1 10
        createImageBitmap(image, 40, 160, 40, 40), //FIRE2 11
        createImageBitmap(image, 80, 160, 40, 40), //GREEN2 12
        createImageBitmap(image, 0, 200, 80, 40), //game over 13
        createImageBitmap(image, 80, 200, 40, 40), //burger 14
        createImageBitmap(image, 0, 240, 80, 40) //score 15

    ]).then((newsprites) => {
        //store sprites somewhere
        sprites = newsprites;
        Character.sprites = [sprites[3], sprites[4], sprites[5]];
        Enemy.sprites = [sprites[7], sprites[8]];
        StartBTN.sprite = sprites[6];
        Fireball.sprites = [sprites[10], sprites[11]];
        Kindball.sprites = [sprites[9], sprites[12]];
        Healthbar.sprite = sprites[14];
        
        establish();
        
    }).catch((bad)=>{ display("oh no: " + bad);});
};

image.src = SPR_FILENAME;
//DANGER ZONE!!!!! DON'T PUT ANYTHING DOWN HERE OR IT WILL MAKE PROBLEMS WITH THE IMAGE LOADING!
//-----------------------------------------------------
//GAMELOOP FUNCTION
function gameLoop(timestamp) {
    
  // 1. Calculate delta time in seconds
  const deltaTime = (timestamp - lastTime) / 1000;
  lastTime = timestamp;
  
  // 2. Update game state
  update(deltaTime);

  // 3. Draw the frame
  draw();

  // 4. Request the next frame
  requestAnimationFrame(gameLoop);
}

//-----------------------------------------------------
//UPDATE FUNCTION
function update(dt) {
    display("State: " + gamestate);
    display("Fireballs: " + Fireballs.length, 2);
    display("Kindballs: " + Kindballs.length, 3);
    animtick(dt);
    if(gamestate == 0){ //normal
        
        const speedthreshold = 2;
        var directionx = Character.xtarget - Character.x;
        var directiony = Character.ytarget - Character.y;
        Character.x += directionx/Character.damping;
        Character.y += directiony/Character.damping;
    
        //display(Math.floor(directionx) + ", " + Math.floor(directiony));
    
        if (Math.abs(directionx) > speedthreshold || Math.abs(directiony) > speedthreshold){
            Character.moving = true;
        } else {
            Character.moving = false;
            Character.x = Character.xtarget;
            Character.y = Character.ytarget;
        }
       
        if (Healthbar.current <= 0){ //death condition
            Character.x = Math.floor(Character.x);
            Character.y = Math.floor(Character.y);
            Character.currentsprite = 2;
            gamestate = 1; 
        } 
        
        //ball logic
        FireballTick(dt);
        KindballTick(dt);
        
        MoveEnemy(dt);
        
    } else if (gamestate == 2) { //title scren
        
    } else if (gamestate == 1) { //dead
        
    }

}

//-----------------------------------------------------
//DRAW FUNCTION
function draw() {
  // Clear the entire canvas before drawing the new frame
  ctx_2.clearRect(0, 0, DISPLAYWIDTH, DISPLAYHEIGHT);
  ctx_3.clearRect(0, 0, DISPLAYWIDTH, DISPLAYHEIGHT);

    if (redrawBackground){
        for (let i = 0; i<grid.height; i++){
            for (let j = 0; j<grid.width;j++){
                ctx_1.drawImage(sprites[grid.cells[i][j]], 40*j, 40*i);    
        }}   
        ctx_1.strokeStyle = "#00ffff";
        ctx_1.strokeRect(0,0,DISPLAYWIDTH,DISPLAYHEIGHT);
        redrawBackground = false;
    }
    
    ctx_2.drawImage(Character.sprites[Character.currentsprite], Character.x,  Character.y);
    ctx_2.drawImage(Enemy.sprites[Enemy.currentsprite], Enemy.x, Enemy.y);
       
    if (gamestate == 2) {
        ctx_3.drawImage(StartBTN.sprite, StartBTN.x, StartBTN.y);
    } else if (gamestate == 1){
        ctx_3.drawImage(sprites[13], 120, 0, sprites[13].width*2, sprites[13].height*2);
    }
    
    if(gamestate != 2){
      
        ctx_3.drawImage(sprites[15], 10, 0);
        
        ctx_3.save();
        ctx_3.font = "bold 20px monospace";
        ctx_3.fillStyle = "#00ffff";
        ctx_3.fillText(score, 70, 27);
        ctx_3.restore();

    }
    
    //draw balls
    for (const f of Fireballs){
        ctx_2.drawImage(f.sprites[f.currentsprite], f.x, f.y); 
    }
    for (const k of Kindballs){
        ctx_2.drawImage(k.sprites[k.currentsprite], k.x, k.y); 
    }
    
    //draw hp
    for (let i = 0; i < Healthbar.current; i++){
        ctx_3.drawImage(Healthbar.sprite, (i*TILESIZE + i*Healthbar.gap), 200);
    }
        
}
 
//called when u click. x,y is the exact place u clicked, if ur
//placing a sprite remember to divide both by the sprite size
//so it works relative to the center 
function clickedHere(x, y){
    
    if(gamestate == 0){
        Character.xtarget = x - TILESIZE/2;
        Character.ytarget = y - TILESIZE/2;    
    } else if (gamestate == 2){
        //S T A R T  G A M E
        if (x < (StartBTN.w+StartBTN.x) && x > StartBTN.x && y < (StartBTN.h+StartBTN.y) && y > StartBTN.y){
            
            gamestate = 0;
        }
    }
}

function establish(){    //set the scene
    gamestate = 2;
    StartBTN.x = 140;
    StartBTN.y = 20;
    Character.x = 280;
    Character.y = 80;
    Character.targetx = Character.x;
    Character.targety = Character.y;
    Enemy.x = 200;
    Enemy.y = 120;
    Enemy.vx = Enemy.minspeed + Math.random()*Enemy.speedvariation;
    Enemy.vy = Enemy.minspeed + Math.random()*Enemy.speedvariation;
    Healthbar.current = Healthbar.max;
    Fireballs.length = 0;
    Kindballs.length = 0;
    score = 0;
    
    requestAnimationFrame(gameLoop);
}
function animtick(dt){
    //characyr
    Character.anim += dt;    
    if (Character.anim > Character.animdelay && Character.moving){
        flip(Character);
        Character.anim = 0;  
    }
    
    //emeny
    Enemy.anim += dt;
    if  (Enemy.anim > Enemy.animdelay){
        flip(Enemy);
        Enemy.anim = 0;
    }
    
    //BALLS
    for (const f of Fireballs){
        f.anim += dt;
        if(f.anim > f.animdelay){
            flip(f);
            f.anim = 0;
        }
    }
    for (const k of Kindballs){
        k.anim += dt;
        if(k.anim > k.animdelay){
            flip(k);
            k.anim = 0;
        } 
    }
}

//#############################################
//HELPERS
//#############################################
function getRandomInt(max){
    return Math.floor(Math.random() * max);
}
function flip(obj){
    if (obj.currentsprite == 0){
        obj.currentsprite = 1;
    } else if (obj.currentsprite == 1) {
        obj.currentsprite = 0; 
    }
}
function display(str, channel = 1){
    var debug = document.getElementById("debuglog" + channel);
    debug.innerHTML = str;
}

//#############################################
//BALL
//#############################################

function FireballTick(dt){
    
    Enemy.timeSinceBall += dt;
    if (Enemy.timeSinceBall > Enemy.ballDelay){
        Enemy.timeSinceBall = 0;
        let newvx = (FIRE_V + Math.random()*FIRE_V_VARIATION) * (Math.random() < 0.5 ? -1 : 1);
        let newvy = (FIRE_V + Math.random()*FIRE_V_VARIATION) * (Math.random() < 0.5 ? -1 : 1);
        let newBall = Fireball(Enemy.x,Enemy.y);
        newBall.vx = newvx;
        newBall.vy = newvy;
    }
    
    for (const f of Fireballs){

        f.x = f.x + f.vx*dt;
        f.y = f.y + f.vy*dt;
        
        if (HitPlayer(f)){
            f.active = false;
            Healthbar.current = Healthbar.current - 1;
        } else if (OutOfBounds(f)){
            f.active = false;
        }
    }
    Fireballs = Fireballs.filter((p) => p.active);
}

function KindballTick(dt){
    //let time_since_last_kind = 0;
    //const KIND_DELAY = 0.8;
    time_since_last_kind += dt;
    if (time_since_last_kind > KIND_DELAY){
        time_since_last_kind = 0;
        let newx = 0;
        let newy = 0;
        let newvx = 0;
        let newvy = 0;
        if (Math.random() < 0.5){
            newx = (Math.random() < 0.5 ? 0 : DISPLAYWIDTH);
            newy = Math.random()*DISPLAYHEIGHT;
            newvx = (KIND_V + Math.random()*KIND_V_VARIATION)*(newx == 0 ? 1 : -1);
            newvy = (KIND_V + Math.random()*KIND_V_VARIATION);
        } else {
            newy = (Math.random() < 0.5 ? 0 : DISPLAYHEIGHT);
            newx = Math.random()*DISPLAYWIDTH;
            newvy = (KIND_V + Math.random()*KIND_V_VARIATION)*(newy == 0 ? 1 : -1);
            newvx = (KIND_V + Math.random()*KIND_V_VARIATION);
        }
        
        let newBall = Kindball(newx - TILESIZE/2, newy - TILESIZE/2);
        newBall.vx = newvx;
        newBall.vy = newvy;
    }
    
    for (const k of Kindballs){
        k.x = k.x + k.vx*dt;
        k.y = k.y + k.vy*dt;
        
        if (HitPlayer(k)){
            k.active = false;
            score += 1;
        } else if (OutOfBounds(k)){
            k.active = false;
        }

    }
    Kindballs = Kindballs.filter((p) => p.active);
}

//these both assume obj has x,y and is 1 tile big
function HitPlayer(obj){
    let correctedx = obj.x + TILESIZE/2;
    let correctedy = obj.y + TILESIZE/2;
    let playerx = Character.x + TILESIZE/2;
    let playery = Character.y + TILESIZE/2;
    if (Math.abs(correctedx - playerx) < HIT_RANGE && Math.abs(correctedy - playery) < HIT_RANGE) {
        return true;
    } else {
        return false;
    }
}

function OutOfBounds(obj){
    let correctedx = obj.x + TILESIZE/2;
    let correctedy = obj.y + TILESIZE/2;
    if (correctedx < 0 || correctedx > DISPLAYWIDTH || correctedy < 0 || correctedy > DISPLAYHEIGHT){
        return true;
    } else {
        return false;
    }
}

function MoveEnemy(dt){
    Enemy.x = Enemy.x + Enemy.vx*dt;
    Enemy.y = Enemy.y + Enemy.vy*dt;
    let safe = 0;
    if(Enemy.x+TILESIZE/2 < 0 || Enemy.x+TILESIZE/2 > DISPLAYWIDTH){
        failsafe++;
        safe++;
        Enemy.vx = 0-Enemy.vx;
    }
    if (Enemy.y+TILESIZE/2 < 0 || Enemy.y+TILESIZE/2 > DISPLAYHEIGHT){
        failsafe++;
        safe++;
        Enemy.vy = 0-Enemy.vy;
    }
    if (safe == 0) failsafe = 0;
    if (failsafe > 3) respawnEnemy();
}

function respawnEnemy(){
    let newx = 0;
    let newy = 0;
    let newvx = 0;
    let newvy = 0;
    if (Math.random() < 0.5){
            newx = (Math.random() < 0.5 ? 0 : DISPLAYWIDTH);
            newy = Math.random()*DISPLAYHEIGHT;
            newvx = (Enemy.minspeed + Math.random()*Enemy.speedvariation)*(newx == 0 ? 1 : -1);
            newvy = (Enemy.minspeed + Math.random()*Enemy.speedvariation);
    } else {
            newy = (Math.random() < 0.5 ? 0 : DISPLAYHEIGHT);
            newx = Math.random()*DISPLAYWIDTH;
            newvy = (Enemy.minspeed + Math.random()*Enemy.speedvariation)*(newy == 0 ? 1 : -1);
            newvx = (Enemy.minspeed + Math.random()*Enemy.speedvariation);
    }
    Enemy.x = newx;
    Enemy.y = newy;
    Enemy.vx = newvx;
    Enemy.vy = newvy;

}
