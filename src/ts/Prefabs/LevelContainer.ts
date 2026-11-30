import AudioManager from "../Managers/AudioManager";
import LevelPanel from "../Panels/LevelPanel";
import MainGame from "../Scenes/MainGame";
import CrateObject from "./CrateObject";

const block = "block";
const key = "key";

export default class LevelContainer extends Phaser.GameObjects.Container {
    public static readonly MoveTime = 120;
    spawnObject: Phaser.GameObjects.Sprite;
    private areaArray: number[][];
    private crateArray: CrateObject[];
    private keyArray: Phaser.GameObjects.Sprite[];
    private keyCount: number = 0;
    private levelPanel: LevelPanel;
    private gridX: number;
    private gridY: number;

    public AllKeyOpen(): boolean {
        return this.keyArray.length == this.keyCount;
    }

    constructor(scene: Phaser.Scene, lPanel: LevelPanel, x: number, y: number, nlevel: number) {
        super(scene, x, y);

        this.keyCount = 0;
        this.levelPanel = lPanel;
        this.areaArray = [];
        this.crateArray = [];
        this.keyArray = [];

        var level = scene.cache.json.get('level_' + nlevel);
        // var startX = -x / 4;
        // var startY = -y + 64;
        var size = 64;
        // center grids of any size where the original 8x8 levels sat
        var grid = level[0].level as number[][];
        var startX = 167 - (grid[0].length - 1) * size / 2;
        var startY = 60 - (grid.length - 1) * size / 2;
        this.gridX = startX;
        this.gridY = startY;
        Object.keys(level).forEach(key => {
            for (var i = 0; i < Object.values(level[key]).length; i++) {
                var levelArr = Object.values(level[key]);
                for (var f = 0; f < (levelArr[i] as number[]).length; f++) {
                    for (var g = 0; g < (levelArr[i][f] as number[]).length; g++) {
                        var block = null; // var keeps the previous cell's sprite otherwise (5 = empty draws nothing)
                        if (levelArr[i][f][g] == 1) {
                            block = scene.add.sprite(startX + (g * size), startY + (f * size), "block").setOrigin(.5);
                        }
                        else if (levelArr[i][f][g] == 0 || levelArr[i][f][g] == 2 || levelArr[i][f][g] == 3) {
                            block = scene.add.sprite(startX + (g * size), startY + (f * size), "ground").setOrigin(.5);
                            //this.sendToBack(block);
                        }
                        else if (levelArr[i][f][g] == 4 || levelArr[i][f][g] == 6 || levelArr[i][f][g] == 7) {
                            block = scene.add.sprite(startX + (g * size), startY + (f * size), "key").setOrigin(.5);
                            this.keyArray.push(block);
                        }

                        if (block != null) {
                            this.add(block);
                        }

                        if (levelArr[i][f][g] == 3 || levelArr[i][f][g] == 7) {
                            block = new CrateObject(scene, startX + (g * size), startY + (f * size), "crate").setScale(.6).setOrigin(.5);
                            this.crateArray.push(block as CrateObject);
                            this.add(block);
                        }
                        else if (levelArr[i][f][g] == 2 || levelArr[i][f][g] == 6) {
                            this.spawnObject = scene.add.sprite(startX + (g * size), startY + (f * size), "spawn").setOrigin(.5);
                            this.spawnObject.setVisible(false);
                            this.playerVectorPosition = new Phaser.Math.Vector2(f, g);
                            this.add(this.spawnObject);
                        }
                    }
                    const myClonedArray = Object.assign([], levelArr[i][f]);
                    this.areaArray.push(myClonedArray);
                }
            }
        });

        // pop tiles in as a diagonal wave
        this.list.forEach((child: Phaser.GameObjects.Sprite) => {
            const scale = child.scale;
            const wave = (child.x - startX + child.y - startY) / size;
            child.setScale(0);
            scene.tweens.add({ targets: child, scale: scale, delay: wave * 25, duration: 250, ease: "Back.easeOut" });
        });

        scene.add.existing(this);
    }

    private CrateAt(row: number, col: number): CrateObject {
        return this.crateArray.find(c => Math.round((c.x - this.gridX) / 64) == col && Math.round((c.y - this.gridY) / 64) == row);
    }

    public update(): void {
        this.crateArray.forEach(element => {
            var wasTouching = element.hasCollide;
            // a crate counts once it rests exactly on a key (tweens end on whole cells)
            var touching = this.keyArray.some(k => k.x === element.x && k.y === element.y);

            if (touching && !wasTouching) element.emit("overlapstart");
            else if (!touching && wasTouching) element.emit("overlapend");
        });
    }

    public SetPhysics(player: Phaser.GameObjects.Sprite): void {
        this.keyArray.forEach(element => {
            element.setName(key);
        });
        this.crateArray.forEach(element => {
            element.
                on("overlapstart", () => {
                    element.setTexture("crate_open");
                    element.hasCollide = true;
                    this.scene.tweens.add({ targets: element, scale: .75, duration: 90, yoyo: true, ease: "Quad.easeOut" });
                    this.keyCount++;
                    AudioManager.Instance.PlaySFXOneShot(this.scene, "crate_enter");
                    if (this.AllKeyOpen()) {
                        this.levelPanel.ShowNext();
                    }
                }).
                on("overlapend", () => {
                    element.setTexture("crate");
                    element.hasCollide = false;
                    element.currentCollide = null;
                    this.keyCount--;
                    AudioManager.Instance.PlaySFXOneShot(this.scene, "crate_exit");
                    this.levelPanel.HideNext();
                });
        });
    }

    dir: Phaser.Math.Vector2;
    playerVectorPosition: Phaser.Math.Vector2;
    public IsMoveable(v: Phaser.Math.Vector2, isPlayer: boolean = true): boolean {
        var pos;
        if (isPlayer) {
            pos = this.areaArray[this.playerVectorPosition.x + v.y][this.playerVectorPosition.y + v.x];
            this.dir = v;
        }
        else {
            pos = this.areaArray[this.playerVectorPosition.x + (v.y * 2)][this.playerVectorPosition.y + (v.x * 2)];
        }
        if (pos != 1 && pos != 5) {
            if (pos == 3 || pos == 7) {
                if (isPlayer) {
                    var isMove = this.IsMoveable(v, false);
                    if (isMove) {
                        this.playerVectorPosition.x += v.y;
                        this.playerVectorPosition.y += v.x;

                        this.areaArray[this.playerVectorPosition.x][this.playerVectorPosition.y] = 0;
                        this.areaArray[this.playerVectorPosition.x + v.y][this.playerVectorPosition.y + v.x] = 3;

                        const crate = this.CrateAt(this.playerVectorPosition.x, this.playerVectorPosition.y);
                        this.bringToTop(crate);
                        this.scene.tweens.add({ targets: crate, x: crate.x + v.x * 64, y: crate.y + v.y * 64, duration: LevelContainer.MoveTime, ease: "Quad.easeOut" });
                        AudioManager.Instance.PlaySFXOneShot(this.scene, "push");
                    }
                    return isMove;
                }
                else {
                    return false;
                }
            }
            if (isPlayer) {
                this.playerVectorPosition.x += v.y;
                this.playerVectorPosition.y += v.x;
            }
            return true;
        }
        return false;
    }
}
