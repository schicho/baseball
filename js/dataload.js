import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";

const DATAPATH = "data/chargingthemound.csv";

function loadData() {
    return d3.dsv(";", DATAPATH, d3.autoType);
}

function getTeamMoundCharges(team, charges) {
    const opponents = new Map();

    for (const charge of charges) {
        const batterTeam = charge.B_C_team;
        const pitcherTeam = charge.P_team;

        if (!batterTeam || !pitcherTeam || batterTeam === pitcherTeam) {
            continue;
        }

        let opponent;
        if (batterTeam === team) {
            opponent = pitcherTeam;
        } else if (pitcherTeam === team) {
            opponent = batterTeam;
        } else {
            continue;
        }

        const intensity = (charge.A ?? 0) + (charge.B ?? 0);
        const stats = opponents.get(opponent) ?? { team: opponent, count: 0, intensity: 0 };
        stats.count += 1;
        stats.intensity += intensity;
        opponents.set(opponent, stats);
    }

    return Array.from(opponents.values(), ({ team: opponent, count, intensity }) => ({
        team: opponent,
        count,
        intensity: intensity / count
    }));
}

export { getTeamMoundCharges, loadData };