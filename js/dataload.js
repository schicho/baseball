import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";

const DATAPATH = "data/chargingthemound.csv";

function getYear(date) {
    const year = date instanceof Date
        ? date.getFullYear()
        : Number(String(date).match(/(\d{4})$/)?.[1]);

    if (!Number.isFinite(year)) {
        throw new Error(`Invalid charge date: ${date}`);
    }

    return year;
}

function loadData() {
    return d3.dsv(";", DATAPATH, d3.autoType).then((charges) => charges.map((charge) => {
        const year = getYear(charge.Date);
        return { ...charge, year, decade: Math.floor(year / 10) * 10 };
    }));
}

function getDecadeSummaries(charges) {
    const summaries = new Map();

    for (const charge of charges) {
        const summary = summaries.get(charge.decade) ?? {
            decade: charge.decade,
            count: 0,
            teamCounts: new Map(),
            highestRatedIncident: null
        };
        const team = charge.B_C_team;

        summary.count += 1;
        if (team) {
            summary.teamCounts.set(team, (summary.teamCounts.get(team) ?? 0) + 1);
        }

        const rating = (charge.A ?? 0) + (charge.B ?? 0);
        if (!summary.highestRatedIncident || rating > summary.highestRatedIncident.rating) {
            summary.highestRatedIncident = {
                batter: charge.Batter_charger || "Unknown charger",
                pitcher: charge.Pitcher || "Unknown pitcher",
                year: charge.year,
                rating,
                batterTeam: charge.B_C_team || "Unknown team",
                pitcherTeam: charge.P_team || "Unknown team"
            };
        }

        summaries.set(charge.decade, summary);
    }

    const formattedSummaries = Array.from(summaries.values(), (summary) => {
        const mostFrequentCount = Math.max(0, ...summary.teamCounts.values());
        const leadingTeams = Array.from(summary.teamCounts)
            .filter(([, count]) => count === mostFrequentCount)
            .map(([team]) => team)
            .sort();
        const teamPhrase = leadingTeams.length > 1
            ? `${leadingTeams.slice(0, -1).join(", ")} and ${leadingTeams.at(-1)}`
            : leadingTeams[0];
        const teamDetail = teamPhrase
            ? `the ${teamPhrase} charged the mound ${mostFrequentCount} ${mostFrequentCount > 1 ? "times" : "time"}`
            : "no charging team was recorded";
        const incident = summary.highestRatedIncident;

        return {
            decade: summary.decade,
            count: summary.count,
            caption: incident
                ? [
                    `In the ${summary.decade}s, ${teamDetail}.`,
                    `The highest-rated brawl was ${incident.batter} (${incident.batterTeam}) vs. ${incident.pitcher} (${incident.pitcherTeam}) in ${incident.year}.`
                ]
                : [`No incidents were recorded in the ${summary.decade}s.`, ""]
        };
    }).sort((a, b) => a.decade - b.decade);

    if (formattedSummaries.length === 0) {
        return [];
    }

    const byDecade = new Map(formattedSummaries.map((summary) => [summary.decade, summary]));
    const completeSummaries = [];
    for (let decade = formattedSummaries[0].decade; decade <= formattedSummaries.at(-1).decade; decade += 10) {
        completeSummaries.push(byDecade.get(decade) ?? {
            decade,
            count: 0,
            caption: [`No incidents were recorded in the ${decade}s.`, ""]
        });
    }
    return completeSummaries;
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
        const stats = opponents.get(opponent) ?? {
            team: opponent, count: 0, intensity: 0, maxIntensity:
                { team: opponent, intensity: 0, date: null }
        };

        stats.count += 1;
        stats.intensity += intensity;
        if (intensity > stats.maxIntensity.intensity) {
            stats.maxIntensity = { team: opponent, intensity: intensity, date: charge.Date };
        }
        opponents.set(opponent, stats);
    }

    return Array.from(opponents.values(), ({ team: opponent, count, intensity, maxIntensity }) => ({
        team: opponent,
        count,
        intensity: intensity / count,
        maxIntensity
    }));
}

function getTeamMoundChargeSummary(interactions) {
    const totalCharges = interactions.reduce((sum, interaction) => sum + interaction.count, 0);
    const biggestRival = interactions.reduce(
        (max, interaction) => interaction.count > max.count ? interaction : max,
        { count: 0 }
    );
    const roughestBrawl = interactions.reduce(
        (max, interaction) => interaction.maxIntensity.intensity > max.maxIntensity.intensity ? interaction : max,
        { maxIntensity: { intensity: 0 } }
    );

    return { totalCharges, biggestRival, roughestBrawl };
}

export { getDecadeSummaries, getTeamMoundCharges, getTeamMoundChargeSummary, loadData };