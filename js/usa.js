import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { feature } from "https://cdn.jsdelivr.net/npm/topojson-client@3/+esm";
import { getTeamMoundCharges, loadData } from "./dataload.js";

const USA_TOPOJSON_URL = "./data/usatopo_no_alaska_hawaii.json";
const HOMECITIES_URL = "./data/homecities.json";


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
        .attr("class", "charge-arcs")
        .attr("id", "charge-arcs-layer")
        .attr("pointer-events", "none");

    const dotg = mapGroup.append("g")
        .attr("class", "team-dots");

    const dotsg = dotg.selectAll("g")
        .data(homeCities.features)
        .join("g")
        .attr("class", "team-dot-group")
        .attr("id", (team) => `team-dot-group-${team.properties.team.replace(/\s+/g, "-")}`)
        .on("mouseover", function (event, team) {
            d3.select(this).select(".hover-group").attr("visibility", "visible");
            drawChargeArcs(team, charges, teamPositions);
        })
        .on("mouseout", function (event, team) {
            d3.select(this).select(".hover-group").attr("visibility", "hidden");
            arcsLayer.selectAll("*").remove();
        });

    dotsg.append("circle")
        .attr("class", "team-dot")
        .attr("cx", (team) => {
            const position = projection(team.geometry.coordinates);
            return position ? position[0] : null;
        })
        .attr("cy", (team) => {
            const position = projection(team.geometry.coordinates);
            return position ? position[1] : null;
        })
        .attr("r", 5)
        .attr("fill", (team) => team.properties.color)

    const hoverG = dotsg.append("g")
        .attr("class", "hover-group")
        .attr("transform", (team) => {
            const position = projection(team.geometry.coordinates);
            return position ? `translate(${position[0]}, ${position[1] - 20})` : null;
        })
        .attr("visibility", "hidden");


    hoverG.append("rect")
        .attr("class", "hover-rect")
        .attr("x", (team) => -team.properties.team.length * 7)
        .attr("y", -20)
        .attr("width", (team) => team.properties.team.length * 7 * 2)
        .attr("height", 27)
        .attr("rx", 5)
        .attr("ry", 5)
        .attr("fill", "white")
        .attr("stroke", "black")
        .attr("stroke-width", 1);

    hoverG.append("text")
        .attr("class", "team-label")
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "upper")
        .text((team) => team.properties.team)
}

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
            .attr("d", path)
            .append("title")
            .text((state) => state.properties.name);

        const charges = await loadData();
        await drawTeamDots(mapG, projection, charges);
    }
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

