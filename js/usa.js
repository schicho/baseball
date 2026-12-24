import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { feature } from "https://cdn.jsdelivr.net/npm/topojson-client@3/+esm";
import { getTeamMoundChargeSummary, getTeamMoundCharges } from "./dataload.js";

const USA_TOPOJSON_URL = "./data/usatopo_no_alaska_hawaii.json";
const HOMECITIES_URL = "./data/homecities.json";

const MIN_DOT_RADIUS = 3;
const MAX_DOT_RADIUS = 10;

export class USAMap {

    constructor(margins, top) {
        this.width = margins.width;
        this.height = margins.height;
        this.marginRight = margins.right;
        this.marginLeft = margins.left;
        this.top = top;
        this.teamMoundData = new Map();
    }

    async render(svg, charges) {
        const MAP_WIDTH = this.width - this.marginLeft - this.marginRight;
        const MAP_HEIGHT = 500;

        this.MAP_WIDTH = MAP_WIDTH;
        this.MAP_HEIGHT = MAP_HEIGHT;

        const mapG = svg.append("g")
            .attr("class", "usa-map")
            .attr("transform", `translate(${this.marginLeft}, ${this.top})`);

        const lineg = mapG.append("g").attr("class", "map-lines");

        const [response, homeCitiesResponse] = await Promise.all([
            fetch(USA_TOPOJSON_URL),
            fetch(HOMECITIES_URL)
        ]);

        if (!response.ok) {
            throw new Error(`Could not load USA TopoJSON (${response.status} ${response.statusText})`);
        }
        if (!homeCitiesResponse.ok) {
            throw new Error(`Could not load home cities (${homeCitiesResponse.status} ${homeCitiesResponse.statusText})`);
        }

        const [topology, homeCities] = await Promise.all([
            response.json(),
            homeCitiesResponse.json()
        ]);

        const states = feature(topology, topology.objects.states);

        const projection = d3.geoAlbersUsa()
            .fitSize([MAP_WIDTH, MAP_HEIGHT], states);

        const path = d3.geoPath(projection);

        lineg.selectAll("path")
            .data(states.features)
            .join("path")
            .attr("class", "usa-state-borders")
            .attr("d", path);

        this.teamPositions = new Map(homeCities.features.map((team) => [
            team.properties.team,
            projection(team.geometry.coordinates)
        ]));

        this.teamMoundData = new Map(homeCities.features.map((team) => {
            const interactions = getTeamMoundCharges(team.properties.team, charges);
            return [team.properties.team, {
                interactions,
                summary: getTeamMoundChargeSummary(interactions)
            }];
        }));

        this.drawInteractionInstructions(mapG);
        this.drawTeamDots(mapG, projection, homeCities.features);
        this.drawMapLegend(mapG);
    }

    drawInteractionInstructions(mapGroup) {
        const descriptionG = mapGroup.append("g")
            .attr("class", "interaction-description")
            .attr("transform", `translate(${200}, ${135}) rotate(7)`);

        descriptionG.append("text")
            .attr("class", "map-interaction-instructions")
            .attr("x", 0)
            .attr("y", 0)
            .text("Hover over a");

        descriptionG.append("text")
            .attr("class", "map-interaction-instructions")
            .attr("x", 0)
            .attr("y", 15)
            .text("team to see its");

        descriptionG.append("text")
            .attr("class", "map-interaction-instructions")
            .attr("x", 0)
            .attr("y", 30)
            .text("interactions with");

        descriptionG.append("text")
            .attr("class", "map-interaction-instructions")
            .attr("x", 0)
            .attr("y", 45)
            .text("other teams.");
    }

    drawTeamDots(mapGroup, projection, teams) {

        const maxCharges = d3.max(teams, (team) =>
            this.teamMoundData.get(team.properties.team).summary.totalCharges
        ) ?? 0;

        const getTeamSlug = (team) => team.properties.team.replace(/\s+/g, "-");
        const getDotPosition = (team) => projection(team.geometry.coordinates);
        const getDotRadius = (team) =>
            this.dotRadiusScale(this.teamMoundData.get(team.properties.team).summary.totalCharges);

        this.dotRadiusScale = d3.scaleSqrt()
            .domain([0, Math.max(1, maxCharges)])
            .range([MIN_DOT_RADIUS, MAX_DOT_RADIUS]);

        const logoClips = mapGroup.append("defs")
            .selectAll("clipPath")
            .data(teams)
            .join("clipPath")
            .attr("id", (team) => `team-logo-clip-${getTeamSlug(team)}`)
            .attr("clipPathUnits", "userSpaceOnUse");

        logoClips.append("circle")
            .attr("cx", (team) => getDotPosition(team)?.[0] ?? 0)
            .attr("cy", (team) => getDotPosition(team)?.[1] ?? 0)
            .attr("r", getDotRadius);

        this.arcsLayer = mapGroup.append("g")
            .attr("id", "charge-arcs-layer")
            .attr("class", "charge-arcs-layer");

        this.teamInfoLayer = mapGroup.append("g")
            .attr("class", "team-info-layer")
            .attr("id", "team-info-layer")
            .attr("transform", "translate(10, 400)");

        const dotsg = mapGroup.append("g")
            .attr("class", "team-dots")
            .selectAll("g")
            .data(teams)
            .join("g")
            .attr("class", "team-dot-group")
            .attr("id", (team) => `team-dot-group-${getTeamSlug(team)}`)
            .on("mouseover", (event, team) => {
                d3.select(event.currentTarget).select(".hover-group").attr("visibility", "visible");
                this.drawChargeArcs(team);
                this.drawTeamInfo(team);
            })
            .on("mouseout", (event) => {
                d3.select(event.currentTarget).select(".hover-group").attr("visibility", "hidden");
                this.arcsLayer.selectAll("*").remove();
                this.teamInfoLayer.selectAll("*").remove();
            });

        dotsg.append("circle")
            .attr("class", "team-dot-background")
            .attr("cx", (team) => getDotPosition(team)?.[0] ?? 0)
            .attr("cy", (team) => getDotPosition(team)?.[1] ?? 0)
            .attr("r", getDotRadius);

        dotsg.append("image")
            .attr("id", (team) => `team-logo-${getTeamSlug(team)}`)
            .attr("class", "team-logo")
            .attr("href", (team) => team.properties.logo)
            .attr("x", (team) => {
                const position = getDotPosition(team);
                return position ? position[0] - getDotRadius(team) : 0;
            })
            .attr("y", (team) => {
                const position = getDotPosition(team);
                return position ? position[1] - getDotRadius(team) : 0;
            })
            .attr("width", (team) => getDotRadius(team) * 2)
            .attr("height", (team) => getDotRadius(team) * 2)
            .attr("preserveAspectRatio", "xMidYMid meet")
            .attr("clip-path", (team) => `url(#team-logo-clip-${getTeamSlug(team)})`)
            .attr("role", "img")
            .attr("visibility", (team) => getDotPosition(team) ? "visible" : "hidden");

        dotsg.append("circle")
            .attr("id", (team) => `team-dot-${getTeamSlug(team)}`)
            .attr("class", "team-dot")
            .attr("cx", (team) => {
                const position = getDotPosition(team);
                return position ? position[0] : null;
            })
            .attr("cy", (team) => {
                const position = getDotPosition(team);
                return position ? position[1] : null;
            })
            .attr("r", getDotRadius)
            .attr("fill", "none");
    }

    drawChargeArcs(team) {
        const teamName = team.properties.team;
        const interactions = this.teamMoundData.get(teamName).interactions
            .filter((interaction) => this.teamPositions.get(interaction.team));

        this.arcWidthScale = d3.scaleQuantize()
            .domain([1, Math.max(2, d3.max(interactions, (interaction) => interaction.count) ?? 1)])
            .range([1.5, 3, 5.5]);

        const arcs = this.arcsLayer.selectAll("path")
            .data(interactions, (interaction) => interaction.team)
            .join("path")
            .attr("class", "charge-arc")
            .attr("d", (interaction) => arcPath(
                this.teamPositions.get(teamName),
                this.teamPositions.get(interaction.team)
            ))
            .attr("stroke-width", (interaction) => this.arcWidthScale(interaction.count))
            .attr("stroke", (interaction) => chargeIntensityToColor(interaction.intensity));

        arcs.each(function () {
            // animate the arcs being drawn outward from the source team dot
            const length = this.getTotalLength();
            d3.select(this)
                .attr("stroke-dasharray", `${length} ${length}`)
                .attr("stroke-dashoffset", length)
                .transition()
                .duration(500)
                .ease(d3.easeCubicOut)
                .attr("stroke-dashoffset", 0);
        });
    }

    drawMapLegend(mapGroup) {
        const legendG = mapGroup.append("g")
            .attr("class", "map-legend")
            .attr("id", "map-legend")
            .attr("transform", `translate(${this.width - this.marginRight - 145}, 340)`);

        const TEXT_RIGHT_OFFSET = 95;

        const lineWidthG = legendG.append("g")
            .attr("class", "legend-line-width")
            .attr("transform", "translate(0, 0)");

        [
            { y: 0, width: 1.5, label: "Fewer charges" },
            { y: 9, width: 3, label: "" },
            { y: 20, width: 5.5, label: "More charges" }
        ].forEach(({ y: lineY, width, label }) => {
            lineWidthG.append("line")
                .attr("x1", 0)
                .attr("x2", 30)
                .attr("y1", lineY)
                .attr("y2", lineY)
                .attr("stroke", "currentColor")
                .attr("stroke-width", width);

            lineWidthG.append("text")
                .attr("x", TEXT_RIGHT_OFFSET)
                .attr("y", lineY + 3)
                .attr("text-anchor", "end")
                .text(label);
        });

        const colorScaleG = legendG.append("g")
            .attr("class", "legend-color-scale")
            .attr("transform", "translate(0, 45)");

        colorScaleG.append("text")
            .attr("y", 0)
            .attr("x", TEXT_RIGHT_OFFSET)
            .attr("text-anchor", "end")
            .text("Average Brawl Intensity");

        [0, 2.5, 5, 7.5, 10].forEach((intensity, index) => {
            const x1 = index * 40;
            colorScaleG.append("line")
                .attr("x1", x1 / 2)
                .attr("x2", x1 / 2 + 15)
                .attr("y1", 10)
                .attr("y2", 10)
                .attr("stroke", chargeIntensityToColor(intensity))
                .attr("stroke-width", 4);
        });

        const dotSizeG = legendG.append("g")
            .attr("class", "legend-dot-size")
            .attr("transform", "translate(0, 75)");

        dotSizeG.append("text")
            .attr("y", 0)
            .attr("x", TEXT_RIGHT_OFFSET)
            .attr("text-anchor", "end")
            .text("Number of Involvements");

        const maxCharges = this.dotRadiusScale.domain()[1];
        [
            { x: 15, radius: this.dotRadiusScale(0), label: "Fewer Involvements" },
            { x: 45, radius: this.dotRadiusScale(maxCharges / 2.5), label: "Moderate Involvements" },
            { x: 80, radius: this.dotRadiusScale(maxCharges / 0.9), label: "More Involvements" }
        ].forEach(({ x, radius, label }) => {
            dotSizeG.append("circle")
                .attr("cx", x)
                .attr("cy", 15)
                .attr("r", radius)
                .attr("stroke", "currentColor")
                .attr("stroke-width", 0.8);
        });
    }

    drawTeamInfo(team) {
        const teamInfoLayer = this.teamInfoLayer;
        const teamName = team.properties.team;
        const { totalCharges, biggestRival, roughestBrawl } = this.teamMoundData.get(teamName).summary;

        teamInfoLayer.selectAll("*").remove();

        teamInfoLayer.append("text")
            .attr("x", 0)
            .attr("y", 0)
            .attr("class", "team-info team-info-title")
            .text(teamName);

        const offsetX = 120;

        teamInfoLayer.append("text")
            .attr("x", 0)
            .attr("y", 30)
            .attr("class", "team-info")
            .text("Total Brawls");

        teamInfoLayer.append("text")
            .attr("x", offsetX)
            .attr("y", 30)
            .attr("class", "team-info")
            .text(`${totalCharges}`);

        teamInfoLayer.append("text")
            .attr("x", 0)
            .attr("y", 50)
            .attr("class", "team-info")
            .text("Biggest Rival");

        teamInfoLayer.append("text")
            .attr("x", offsetX)
            .attr("y", 50)
            .attr("class", "team-info")
            .text(`${biggestRival.team} (${biggestRival.count} charges)`);

        teamInfoLayer.append("text")
            .attr("x", 0)
            .attr("y", 70)
            .attr("class", "team-info")
            .text("Roughest Brawl");

        teamInfoLayer.append("text")
            .attr("x", offsetX)
            .attr("y", 70)
            .attr("class", "team-info")
            .text(`${roughestBrawl.team} (${roughestBrawl.maxIntensity.date})`);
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
