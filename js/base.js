import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { USAMap } from "./usa.js";
import { DecadeBarChart } from "./decade-chart.js";
import { Title } from "./title.js";
import { PosterStats } from "./poster-stats.js";
import { loadData } from "./dataload.js";

// A0 portrait dimensions in millimetres. The viewBox remains scalable in a
// browser while the physical attributes preserve the intended print size.
const width = 841;
const height = 1189;
const marginTop = 100;
const marginRight = 50;
const marginBottom = 50;
const marginLeft = 50;

const MARGINS = { width: width, height: height, top: marginTop, right: marginRight, bottom: marginBottom, left: marginLeft };

const svg = d3.create("svg")
    .attr("xmlns", "http://www.w3.org/2000/svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("width", `${width}mm`)
    .attr("height", `${height}mm`)
    .attr("preserveAspectRatio", "xMidYMid meet")
    .attr("role", "img");

svg.append("rect")
    .attr("class", "poster-background")
    .attr("width", width)
    .attr("height", height);

const title = new Title(MARGINS);
await title.render(svg);

const charges = await loadData();

const mapTop = 170;
const usaMap = new USAMap(MARGINS, mapTop);
await usaMap.render(svg, charges);

const statsTop = 690;
const posterStats = new PosterStats(MARGINS, statsTop);
posterStats.render(svg, charges);

const chartTop = 1050;
const decadeBarChart = new DecadeBarChart(MARGINS, chartTop);
decadeBarChart.render(svg, charges);

document.querySelector("#container").append(svg.node());