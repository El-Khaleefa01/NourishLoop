import type { Config } from "tailwindcss";
const config: Config = { content: ["./app/**/*.{js,ts,jsx,tsx,mdx}","./components/**/*.{js,ts,jsx,tsx,mdx}"], theme: { extend: { colors: { forest: "#123D2B", leaf: "#70D66B", lime: "#D9F99D", cream: "#F7F5EC", ink: "#17251D" } } }, plugins: [] };
export default config;