import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7/+esm";

export class Title {

    constructor(margins) {
        this.width = margins.width;
        this.height = margins.height;
        this.marginTop = margins.top;
        this.marginRight = margins.right;
        this.marginLeft = margins.left;
    }

    async render(svg) {

        const TextOffset = 10;

        const titleG = svg.append("g")
            .attr("class", "title")
            .attr("transform", `translate(${this.marginLeft}, ${this.marginTop})`);

        titleG.append("text")
            .attr("class", "title-text")
            .attr("x", TextOffset)
            .attr("y", 0)
            .attr("text-anchor", "left")
            .text("Charging the Mound");

        titleG.append("text")
            .attr("class", "subtitle-text")
            .attr("x", TextOffset)
            .attr("y", 35)
            .attr("text-anchor", "left")
            .text("A history of baseball’s most heated moments from 1950–2025");

    }
}