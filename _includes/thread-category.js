function getThreadCategorySegmentHref(category, folderSegments, folderIndexByPath, language) {
    const segments = [category, ...folderSegments].filter(Boolean);
    const folderPath = `/${segments.join("/")}`;
    const localizedFolderPath = language === "en" ? `${folderPath}/en` : folderPath;
    const folderIndex = folderIndexByPath?.get(localizedFolderPath) || folderIndexByPath?.get(folderPath);
    if (folderIndex?.url) return folderIndex.url;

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
