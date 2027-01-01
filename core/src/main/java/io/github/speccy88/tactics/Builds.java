package io.github.speccy88.tactics;

/** Each floor offers a defensive/melee, precision and magic choice to every hero. */
public final class Builds {
    private Builds() {}
    public static final String[] HERO={"Vanguard","Ranger","Weaver"};
    public static final String[] SKILL={"Ram","Skewer","Flare","Fire pot"};
    public static final String[] NAME={"Undertow","Long draw","Kindling",
        "Shell plate","First blood","Overflow",
        "Lifeline","Snare wire","Quick spark",
        "Shield oath","Deadeye","Sunburst"};
    public static final String[] DESC={
        "Push on adjacent strikes. Ram pushes one tile farther. Collisions stagger and hurt.",
        "Gain two tiles of reach and deal +1 damage at range, even with a sword.",
        "Skills burn dry foes for two extra turns. Flare burns longer.",
        "Gain 8 max health and 3 guard after using a skill.",
        "Deal 3 extra damage to enemies at full health.",
        "Skills hit the tiles next to the target for 4 damage too.",
        "Heal 1 health for every enemy you defeat.",
        "Basic attacks from 3 or more tiles away pin enemies for one turn.",
        "Your skill costs one less focus and recharges one turn sooner.",
        "Gain 3 guard every time you hit an adjacent foe. Melee hits deal +3.",
        "All basic attacks deal +2 damage. Ranged hits gain another +1.",
        "Your skill deals 5 extra damage to each direct target."
    };
    public static final int PUSH=0,REACH=1,BURN=2,SHELL=3,FIRST=4,SPLASH=5,LEECH=6,
        PIN=7,QUICK=8,OATH=9,DEADEYE=10,SUN=11;
    static int health(int hero) { return new int[]{36,31,28}[hero]; }
}
