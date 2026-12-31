function populateArchiveTextDescriptions(content, language) {
    content.querySelectorAll(".archive-text").forEach(($text) => {
        if ($text.querySelector(".archive-text-desc")) return;

        const description = language === "ko"
            ? $text.dataset.descKo
            : $text.dataset.desc;
        if (!description) return;

        description.split(/\\n|\r?\n/).forEach((line) => {
            const $description = document.createElement("div");
            $description.className = "archive-text-desc";
            $description.textContent = line;
            $text.appendChild($description);
        });
    });
}
