import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { feature } from "https://cdn.jsdelivr.net/npm/topojson-client@3/+esm";
import { getTeamMoundCharges, loadData } from "./dataload.js";

const USA_TOPOJSON_URL = "./data/usatopo_no_alaska_hawaii.json";
const HOMECITIES_URL = "./data/homecities.json";

export class USAMap {

    constructor(canvasWidth, canvasHeight, marginTop, marginRight, marginBottom, marginLeft) {
        this.width = canvasWidth;
        this.height = canvasHeight;
        this.marginTop = marginTop;
        this.marginRight = marginRight;
        this.marginBottom = marginBottom;
        this.marginLeft = marginLeft;
    }

    async render(svg) {
        const MAP_WIDTH = this.width - this.marginLeft - this.marginRight;
        const MAP_HEIGHT = 500;

        const mapG = svg.append("g")
            .attr("class", "usa-map")
            .attr("transform", `translate(${this.marginLeft}, ${this.height - MAP_HEIGHT})`);

        const lineg = mapG.append("g").attr("class", "map-lines");

        const response = await fetch(USA_TOPOJSON_URL);

        if (!response.ok) {
            throw new Error(`Could not load USA TopoJSON (${response.status} ${response.statusText})`);
        }

        const topology = await response.json();
        const states = feature(topology, topology.objects.states);

        const projection = d3.geoAlbersUsa()
            .fitSize([MAP_WIDTH, MAP_HEIGHT], states);

        const path = d3.geoPath(projection);

        lineg.selectAll("path")
            .data(states.features)
            .join("path")
            .attr("class", "state-borders")
            .attr("d", path);

        const charges = await loadData();
        await drawTeamDots(mapG, projection, charges);
    }
}

async function drawTeamDots(mapGroup, projection, charges) {
    const response = await fetch(HOMECITIES_URL);

    if (!response.ok) {
        throw new Error(`Could not load home cities (${response.status} ${response.statusText})`);
    }

    const homeCities = await response.json();
    const teamPositions = new Map(homeCities.features.map((team) => [
        team.properties.team,
        projection(team.geometry.coordinates)
    ]));

    const arcsLayer = mapGroup.append("g")
        .attr("id", "charge-arcs-layer")
        .attr("pointer-events", "none");

    const teamInfoLayer = mapGroup.append("g")
        .attr("class", "team-info-layer")
        .attr("id", "team-info-layer")
        .attr("pointer-events", "none")
        .attr("transform", `translate(10, 400)`);

    const dotg = mapGroup.append("g")
        .attr("class", "team-dots");

    const dotSize = 5;

    const dotsg = dotg.selectAll("g")
        .data(homeCities.features)
        .join("g")
        .attr("class", "team-dot-group")
        .attr("id", (team) => `team-dot-group-${team.properties.team.replace(/\s+/g, "-")}`)
        .on("mouseover", function (event, team) {
            d3.select(this).select(".hover-group").attr("visibility", "visible");
            drawChargeArcs(team, charges, teamPositions);
            drawTeamInfo(team, charges);
        })
        .on("mouseout", function (event, team) {
            d3.select(this).select(".hover-group").attr("visibility", "hidden");
            d3.selectAll(".team-dot").attr("r", dotSize); // reset radius
            arcsLayer.selectAll("*").remove();
            teamInfoLayer.selectAll("*").remove();
        });

    dotsg.append("circle")
        .attr("id", (team) => `team-dot-${team.properties.team.replace(/\s+/g, "-")}`)
        .attr("class", "team-dot")
        .attr("cx", (team) => {
            const position = projection(team.geometry.coordinates);
            return position ? position[0] : null;
        })
        .attr("cy", (team) => {
            const position = projection(team.geometry.coordinates);
            return position ? position[1] : null;
        })
        .attr("r", dotSize)
        .attr("fill", (team) => team.properties.color)
}

function chargeIntensityToColor(intensity) {
    if (intensity < 0 || intensity > 10) {
        throw new Error(`Invalid charge intensity: ${intensity}`);
    }
    const colorscale = d3.scaleSequential(d3.interpolateYlOrRd);
    const color = colorscale(intensity / 10);
    return color;
}

function arcPath(start, end) {
    // d3 doesn't really have a simple builtin curve generator for some reason.
    // So we do a simple quadratic bezier curve with a control point offset from the midpoint of the line segment.
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const distance = Math.hypot(dx, dy);

    if (distance < 1) {
        return `M${start[0]},${start[1]} C${start[0] + 18},${start[1] - 25} ${start[0] - 18},${start[1] - 25} ${start[0]},${start[1]}`;
    }

    const offset = Math.min(distance * 0.20, 75);
    const controlX = (start[0] + end[0]) / 2 - (dy / distance) * offset;
    const controlY = (start[1] + end[1]) / 2 + (dx / distance) * offset;

    const path = d3.path();
    path.moveTo(start[0], start[1]);
    path.quadraticCurveTo(controlX, controlY, end[0], end[1]);
    return path.toString();
}

function drawChargeArcs(team, charges, teamPositions) {
    const arcsLayer = d3.select("#charge-arcs-layer");

    const interactions = getTeamMoundCharges(team.properties.team, charges)
        .filter((interaction) => teamPositions.get(interaction.team));

    const widthScale = d3.scaleLinear()
        .domain([1, Math.max(2, d3.max(interactions, (interaction) => interaction.count) ?? 1)])
        .range([1.5, 5]);

    arcsLayer.selectAll("path")
        .data(interactions, (interaction) => interaction.team)
        .join("path")
        .attr("class", "charge-arc")
        .attr("d", (interaction) => arcPath(
            teamPositions.get(team.properties.team),
            teamPositions.get(interaction.team)
        ))
        .attr("stroke-width", (interaction) => widthScale(interaction.count))
        .attr("stroke", (interaction) => chargeIntensityToColor(interaction.intensity))
        .attr("fill", "none");
}

function drawTeamInfo(team, charges) {
    const teamInfoLayer = d3.select("#team-info-layer");
    teamInfoLayer.selectAll("*").remove();

    const interactions = getTeamMoundCharges(team.properties.team, charges)
        .filter((interaction) => interaction.count > 0);

    teamInfoLayer.append("text")
        .attr("x", 0)
        .attr("y", 0)
        .attr("class", "team-info")
        .attr("font-weight", "bold")
        .attr("font-size", "24px")
        .text(`${team.properties.team}`);


    const totalCharges = interactions.reduce((sum, interaction) => sum + interaction.count, 0);
    const biggestRival = interactions.reduce((max, interaction) => interaction.count > max.count ? interaction : max, { count: 0 });
    const roughestBrawl = interactions.reduce((max, interaction) => interaction.maxIntensity.intensity > max.maxIntensity.intensity ? interaction : max, { maxIntensity: { intensity: 0 } });

    // Increase size of rival team dots on the map
    d3.select(`#team-dot-${biggestRival.team.replace(/\s+/g, "-")}`).attr("r", 10);
    d3.select(`#team-dot-${roughestBrawl.team.replace(/\s+/g, "-")}`).attr("r", 10);

    const offsetX = 120;

    teamInfoLayer.append("text")
        .attr("x", 0)
        .attr("y", 30)
        .attr("class", "team-info")
        .text(`Total Charges`);

    teamInfoLayer.append("text")
        .attr("x", offsetX)
        .attr("y", 30)
        .attr("class", "team-info")
        .text(`${totalCharges}`);


    teamInfoLayer.append("text")
        .attr("x", 0)
        .attr("y", 50)
        .attr("class", "team-info")
        .text(`Biggest Rival`);

    teamInfoLayer.append("text")
        .attr("x", offsetX)
        .attr("y", 50)
        .attr("class", "team-info")
        .text(`${biggestRival.team} (${biggestRival.count} charges)`);


    teamInfoLayer.append("text")
        .attr("x", 0)
        .attr("y", 70)
        .attr("class", "team-info")
        .text(`Roughest Brawl`);

    teamInfoLayer.append("text")
        .attr("x", offsetX)
        .attr("y", 70)
        .attr("class", "team-info")
        .text(`${roughestBrawl.team} (${roughestBrawl.maxIntensity.date})`);
}

