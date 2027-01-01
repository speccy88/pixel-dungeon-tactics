package io.github.speccy88.tactics;

public final class Enemy {
    public static final int GEL=0, BAT=1, BOW=2, MAUL=3, PIKE=4, IMP=5, WISP=6, KING=7;
    public static final String[] NAME = {"Lime drop","Duskwing","Bone bow","Bell guard","Reef lancer",
        "Cinder imp","Hush wisp","The Drowned King"};
    public static final String[] TIP = {"A slow bruiser. Push it into spikes.",
        "Swoops into melee. Lure it away from the pack.",
        "Aims down a line. Step off the red tiles before it fires.",
        "Swings a heavy hammer. Get clear of the marked area.",
        "Telegraphs a piercing thrust from two tiles away.",
        "Marks a small blast. Move diagonally out of its reach.",
        "Drains one focus on contact. Strike from a distance.",
        "Resists pushes, but Ram interrupts his attacks. Dodge marked tides. Reinforcements arrive at two health thresholds."};
    private static final int[] LIFE = {8,6,9,16,12,10,9,96};
    private static final int[] POWER = {3,2,6,9,7,7,4,12};
    final int type, max, damage;
    int p,hp,aim=-1,alert,pin,burn,stun,pattern,recovery,stage;
    public Enemy(int type, int pos, int depth) {
        this.type=type; p=pos;
        max=hp=LIFE[type]+(type==KING?0:Math.min(6,(depth-1)*2));
        damage=POWER[type]+(depth-1)/2;
    }
    public String name() { return NAME[type]; }
    boolean ready() { return hp>0 && stun==0; }
}
