function getThreadCategoryHref(post, folderIndexByPath) {
    const category = post.category;
    if (!category) return null;

    const pathname = new URL(post.url, window.location.origin).pathname;
    const segments = pathname.split("/").filter(Boolean).map(decodeURIComponent);
    const isFolderIndex = pathname.endsWith("/") || pathname.endsWith("/index.html");
    const folderSegments = pathname.endsWith("/index.html")
        ? segments.slice(0, -1)
        : isFolderIndex
            ? segments
            : segments.slice(0, -1);
    if (folderSegments[0] !== category) {
        return folderIndexByPath?.get(`/${category}`)?.url || `/${category}/`;
    }

    let folderPath = `/${category}`;
    let categoryIndex = folderIndexByPath?.get(folderPath);
    folderSegments.slice(1).forEach((segment) => {
        folderPath += `/${segment}`;
        categoryIndex = folderIndexByPath?.get(folderPath) || categoryIndex;
    });
    return categoryIndex?.url || folderIndexByPath?.get(`/${category}`)?.url || `/${category}/`;
}
