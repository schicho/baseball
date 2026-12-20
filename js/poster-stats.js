import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";

function getTopCounts(counts) {
    return Array.from(counts, ([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
        .slice(0, 3);
}

export function getPosterStats(charges) {
    const chargingTeams = new Map();
    const chargedTeams = new Map();
    const chargingPlayers = new Map();
    const chargedPlayers = new Map();
    const matchups = new Map();

    for (const charge of charges) {
        const { B_C_team: batterTeam, P_team: pitcherTeam } = charge;

        if (batterTeam) {
            chargingTeams.set(batterTeam, (chargingTeams.get(batterTeam) ?? 0) + 1);
        }
        if (pitcherTeam) {
            chargedTeams.set(pitcherTeam, (chargedTeams.get(pitcherTeam) ?? 0) + 1);
        }
        if (charge.Batter_charger) {
            chargingPlayers.set(charge.Batter_charger, (chargingPlayers.get(charge.Batter_charger) ?? 0) + 1);
        }
        if (charge.Pitcher) {
            chargedPlayers.set(charge.Pitcher, (chargedPlayers.get(charge.Pitcher) ?? 0) + 1);
        }

        if (batterTeam && pitcherTeam && batterTeam !== pitcherTeam) {
            const opponents = matchups.get(batterTeam) ?? new Map();
            opponents.set(pitcherTeam, (opponents.get(pitcherTeam) ?? 0) + 1);
            matchups.set(batterTeam, opponents);
        }
    }

    const teamPairs = new Map();
    for (const [team, opponents] of matchups) {
        for (const opponent of opponents.keys()) {
            const pair = [team, opponent].sort((a, b) => a.localeCompare(b));
            teamPairs.set(JSON.stringify(pair), pair);
        }
    }

    const oneSidedMatchup = [];
    for (const [team, opponent] of teamPairs.values()) {
        const teamCount = matchups.get(team)?.get(opponent) ?? 0;
        const opponentCount = matchups.get(opponent)?.get(team) ?? 0;
        if (teamCount !== opponentCount) {
            const [chargingTeam, chargedTeam, chargingCount, chargedCount] = teamCount > opponentCount
                ? [team, opponent, teamCount, opponentCount]
                : [opponent, team, opponentCount, teamCount];
            oneSidedMatchup.push({
                chargingTeam,
                chargedTeam,
                chargingCount,
                chargedCount,
                margin: Math.abs(teamCount - opponentCount)
            });
        }
    }

    oneSidedMatchup.sort((a, b) =>
        b.margin - a.margin
        || b.chargingCount - a.chargingCount
        || a.chargingTeam.localeCompare(b.chargingTeam)
        || a.chargedTeam.localeCompare(b.chargedTeam)
    );

    return {
        total: charges.length,
        highIntensity: charges.filter((charge) => charge.A === 5 || charge.B === 5).length,
        chargingTeams: getTopCounts(chargingTeams),
        chargedTeams: getTopCounts(chargedTeams),
        chargingPlayers: getTopCounts(chargingPlayers),
        chargedPlayers: getTopCounts(chargedPlayers),
        oneSidedMatchup: oneSidedMatchup[0] ?? null
    };
}

export class PosterStats {
    constructor(margins, top) {
        this.width = margins.width;
        this.marginRight = margins.right;
        this.marginLeft = margins.left;
        this.top = top;
    }

    render(svg, charges) {
        const stats = getPosterStats(charges);
        const chartWidth = this.width - this.marginLeft - this.marginRight;
        const colGap = 30;
        const cardWidth = (chartWidth - colGap * 2) / 3;
        const cardHeight = 92;
        const rowGap = 8;

        const statsG = svg.append("g")
            .attr("class", "poster-stats")
            .attr("transform", `translate(${this.marginLeft}, ${this.top})`);

        const cards = [
            { title: "TOTAL INCIDENTS", value: stats.total, type: "number", row: 0, column: 0 },
            { title: "MOST OFTEN CHARGING", values: stats.chargingTeams, type: "list", row: 0, column: 1 },
            { title: "TOP CHARGERS", values: stats.chargingPlayers, type: "list", row: 0, column: 2 },
            { title: "HIGH-INTENSITY CHARGES", value: stats.highIntensity, type: "number", row: 1, column: 0 },
            { title: "MOST OFTEN CHARGED", values: stats.chargedTeams, type: "list", row: 1, column: 1 },
            { title: "PITCHERS CHARGED AT", values: stats.chargedPlayers, type: "list", row: 1, column: 2 },
            { title: "MOST ONE-SIDED MATCHUP", type: "matchup", row: 2, column: 0 },
            { title: "WHAT IS A MOUND CHARGING?", type: "explanation", row: 2, column: 1 }
        ];

        const cardGroups = statsG.selectAll(".stats-card")
            .data(cards)
            .join("g")
            .attr("class", "stats-card")
            .attr("transform", ({ row, column }) =>
                `translate(${column * (cardWidth + colGap)}, ${row * (cardHeight + rowGap)})`
            );

        cardGroups.append("text")
            .attr("class", "stats-card-title")
            .attr("x", 10)
            .attr("y", 20)
            .text(({ title }) => title);

        cardGroups.filter(({ type }) => type === "number")
            .append("text")
            .attr("class", ({ title }) => title === "HIGH-INTENSITY CHARGES"
                ? "stats-card-number stats-card-number-intense"
                : "stats-card-number")
            .attr("x", 10)
            .attr("y", 68)
            .text(({ value }) => value);

        cardGroups.filter(({ type }) => type === "list")
            .each(function ({ values }) {
                const card = d3.select(this);
                const entries = card.selectAll(".stats-card-list-item")
                    .data(values)
                    .join("g")
                    .attr("class", "stats-card-list-item")
                    .attr("transform", (_, index) => `translate(10, ${28 + index * 20})`)
                    .attr("aria-label", ({ name, count }, index) =>
                        `${name}, ${count} charges, rank ${index + 1}`
                    );

                entries.each(function ({ name, count }, index) {
                    const entry = d3.select(this);
                    const baseFill = d3.interpolateYlOrRd(Math.max(0.35, 0.95 - index * 0.3));

                    const diamond = entry.append("g")
                        .attr("class", "stats-card-base-diamond")
                        .attr("transform", "translate(2, 4) scale(0.8)");

                    diamond.selectAll(".stats-card-base")
                        .data([
                            { x: 16, y: 9, loaded: index >= 0 },
                            { x: 9, y: 2, loaded: index >= 1 },
                            { x: 2, y: 9, loaded: index >= 2 }
                        ])
                        .join("path")
                        .attr("class", ({ loaded }) =>
                            `stats-card-base${loaded ? " stats-card-base-loaded" : ""}`
                        )
                        .attr("transform", ({ x, y }) => `translate(${x}, ${y})`)
                        .attr("d", "M0,-4L4,0L0,4L-4,0Z")
                        .attr("fill", ({ loaded }) => loaded ? baseFill : "var(--poster-background-color)");

                    entry.append("text")
                        .attr("class", "stats-card-entry")
                        .attr("x", 25)
                        .attr("y", 14)
                        .attr("fill", baseFill)
                        .text(name);

                    entry.append("text")
                        .attr("class", "stats-card-entry")
                        .attr("x", cardWidth - 40)
                        .attr("y", 14)
                        .attr("text-anchor", "end")
                        .attr("fill", baseFill)
                        .text(count);
                });
            });

        cardGroups.filter(({ type }) => type === "matchup")
            .append("text")
            .attr("class", "stats-card-value")
            .attr("x", 10)
            .attr("y", 52)
            .text(stats.oneSidedMatchup
                ? `${stats.oneSidedMatchup.chargingTeam} → ${stats.oneSidedMatchup.chargedTeam}`
                : "No matchup recorded");

        cardGroups.filter(({ type }) => type === "matchup")
            .append("text")
            .attr("class", "stats-card-detail")
            .attr("x", 10)
            .attr("y", 73)
            .text(stats.oneSidedMatchup
                ? `${stats.oneSidedMatchup.chargingCount} to ${stats.oneSidedMatchup.chargedCount} charges.`
                : "");

        const explanation = cardGroups.filter(({ type }) => type === "explanation");
        explanation.append("text")
            .attr("class", "stats-card-detail")
            .attr("x", 10)
            .attr("y", 49)
            .text("A batter rushes the pitcher’s mound after a confrontation, usually following a");
        explanation.append("text")
            .attr("class", "stats-card-detail")
            .attr("x", 10)
            .attr("y", 69)
            .text("hit-by-pitch. It often sparks a bench-clearing brawl, which can escalate into");
        explanation.append("text")
            .attr("class", "stats-card-detail")
            .attr("x", 10)
            .attr("y", 89)
            .text("a full-blown fight.");
    }
}
