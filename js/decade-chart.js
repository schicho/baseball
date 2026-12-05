import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";
import { getDecadeSummaries, loadData } from "./dataload.js";

export class DecadeBarChart {
    constructor(margins, chartTop) {
        this.width = margins.width;
        this.marginRight = margins.right;
        this.marginLeft = margins.left;
        this.chartTop = chartTop;
    }

    async render(svg) {
        const charges = await loadData();
        const decades = getDecadeSummaries(charges);
        const maxCount = d3.max(decades, ({ count }) => count) ?? 1;

        const chartWidth = this.width - this.marginLeft - this.marginRight;
        const plotHeight = 58;
        const chartG = svg.append("g")
            .attr("class", "decade-chart")
            .attr("transform", `translate(${this.marginLeft}, ${this.chartTop})`);

        const insight = chartG.append("text")
            .attr("class", "decade-insight")
            .attr("x", 10)
            .attr("y", plotHeight + 45);

        const x = d3.scaleBand()
            .domain(decades.map(({ decade }) => decade))
            .range([0, chartWidth])
            .padding(0.16);
        const y = d3.scaleLinear()
            .domain([0, maxCount])
            .nice()
            .range([plotHeight, 0]);
        const color = d3.scaleSequential(d3.interpolateYlOrRd)
            .domain([0, maxCount]);

        chartG.append("text")
            .attr("class", "decade-chart-title")
            .attr("x", 0)
            .attr("y", -14)
            .attr("transform", "translate(10, 0)")
            .text("Brawls by Decade");

        chartG.selectAll(".decade-bar")
            .data(decades)
            .join("rect")
            .attr("class", "decade-bar")
            .attr("x", ({ decade }) => x(decade))
            .attr("y", ({ count }) => y(count))
            .attr("width", x.bandwidth())
            .attr("height", ({ count }) => plotHeight - y(count))
            .attr("fill", ({ count }) => color(count))
            .on("mouseover", function (event, { decade, count, caption }) {
                insight.selectAll("tspan")
                    .data(caption)
                    .join("tspan")
                    .attr("x", 10)
                    .attr("dy", (line, index) => index === 0 ? 0 : index * 20) // line spacing
                    .text((line) => line);

                //increase height of bar on hover
                d3.select(this)
                    .transition()
                    .duration(100)
                    .attr("y", y(count) - 4)
                    .attr("height", plotHeight - y(count) + 4);

                d3.select(`#decade-count-${decade}`)
                    .transition()
                    .duration(100)
                    .attr("y", y(count) - 8);
            })
            .on("mouseout", function (event, { decade, count }) {
                insight.text("");

                d3.select(this)
                    .transition()
                    .duration(100)
                    .attr("y", y(count))
                    .attr("height", plotHeight - y(count));

                d3.select(`#decade-count-${decade}`)
                    .transition()
                    .duration(100)
                    .attr("y", y(count) - 4);
            });

        chartG.selectAll(".decade-count")
            .data(decades)
            .join("text")
            .attr("class", "decade-count")
            .attr("id", ({ decade }) => `decade-count-${decade}`)
            .attr("x", ({ decade }) => x(decade) + x.bandwidth() / 2)
            .attr("y", ({ count }) => y(count) - 4)
            .attr("text-anchor", "middle")
            .text(({ count }) => count);

        chartG.append("line")
            .attr("class", "decade-axis")
            .attr("x1", 0)
            .attr("x2", chartWidth)
            .attr("y1", plotHeight)
            .attr("y2", plotHeight);

        chartG.selectAll(".decade-label")
            .data(decades)
            .join("text")
            .attr("class", "decade-label")
            .attr("x", ({ decade }) => x(decade) + x.bandwidth() / 2)
            .attr("y", plotHeight + 16)
            .attr("text-anchor", "middle")
            .text(({ decade }) => `${decade}s`);
    }
}
