function getThreadCategorySegmentHref(category, folderSegments, folderIndexByPath, language) {
    const segments = [category, ...folderSegments].filter(Boolean);
    const folderPath = `/${segments.join("/")}`;
    if (category === "archive" || category === "sunrise") {
        const folderIndex = folderIndexByPath?.get(folderPath);
        return folderIndex?.url || `${folderPath}/`;
    }
    const localizedFolderPath = language === "en" ? `${folderPath}/en` : folderPath;
    const folderIndex = folderIndexByPath?.get(localizedFolderPath) || folderIndexByPath?.get(folderPath);
    if (folderIndex?.url) return folderIndex.url;

    if (language === "en") {
        const localizedSegments = [...segments];
        localizedSegments.splice(localizedSegments.length, 0, "en");
        return `/${localizedSegments.map(encodeURIComponent).join("/")}/`;
    }
    return `/${segments.map(encodeURIComponent).join("/")}/`;
}

function renderThreadCategoryLinks(container, parts) {
    const children = [];
    parts.forEach(({ label, href }, index) => {
        if (index > 0) children.push(document.createTextNode(" · "));
        const $link = document.createElement("a");
        $link.className = "thread-post-category-link";
        $link.href = href;
        $link.textContent = label;
        children.push($link);
    });
    container.replaceChildren(...children);
}
