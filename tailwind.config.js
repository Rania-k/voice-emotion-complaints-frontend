/** Compiled at build time instead of using the Tailwind Play CDN at runtime. */
module.exports = {
  content: ["./*.html", "./assets/js/**/*.js"],
  theme: {
    extend: {
      colors: {
        primary: "#2C7A7B",
        "user-bubble": "#2C7A7B",
        "bot-bubble": "#F3F4F6",
        "bg-happy": "rgba(76, 175, 80, 0.08)",
        "bg-sad": "rgba(33, 150, 243, 0.08)",
        "bg-angry": "rgba(244, 67, 54, 0.08)",
        "bg-fear": "rgba(156, 39, 176, 0.08)",
        "bg-neutral": "rgba(158, 158, 158, 0.08)",
      },
    },
  },
};
