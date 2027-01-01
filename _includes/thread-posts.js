function listPostsInThreadLayout($latestPostsBox, jsonData, locale, options, config = {}) {
    const pageSize = 12;
    const language = localStorage.getItem("lang");
    const requestedYear = new URLSearchParams(window.location.search).get("thread-year");
    const selectedYear = /^\d{4}$/.test(requestedYear || "") ? requestedYear : null;
    const feedURL = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const folderIndexPosts = [...jsonData, ...(config.blogStatsPosts || [])];
    const folderIndexByPath = getThreadFolderIndexNames(folderIndexPosts);
    const sortAscending = /^\/sunrise(?:\/|$)/.test(window.location.pathname);

    const getCandidates = (posts) => posts.filter((post) => {
        if (language === "ko") return !post.url.includes("/en/");
        return post.category === "archive" || post.category === "sunrise" || post.url.includes("/en/");
    });
    const filterFeedPosts = (candidates) => candidates
        .filter((post) => {
            if (isThreadVideoArchiveIndex(post)) return false;
            const isArchiveIndex = isArchiveFolderIndex(post);
            if (post.url.includes("legacy") && !isArchiveIndex) return false;
            return isArchiveIndex || !isFolderIndexPost(post);
        })
        .sort((a, b) => {
            const aDate = a.updateDate || a.createDate || a.date || "1930-01-01";
            const bDate = b.updateDate || b.createDate || b.date || "1930-01-01";
            const dateDifference = new Date(aDate).getTime() - new Date(bDate).getTime();
            return sortAscending ? dateDifference : -dateDifference;
        });
    const candidates = config.preFiltered ? jsonData : getCandidates(jsonData);
    const posts = filterFeedPosts(candidates);
    const statsPosts = config.blogStatsPosts
        ? filterFeedPosts(getCandidates(config.blogStatsPosts))
        : posts;
    updateThreadBlogStats(statsPosts, language);

    $latestPostsBox.className = "thread-timeline";
    const $feed = document.createElement("div");
    $feed.className = "thread-post-list";
    $latestPostsBox.replaceChildren($feed);

    let activeObserver;
    const renderPosts = (query = "") => {
        activeObserver?.disconnect();
        $feed.replaceChildren();
        const $postNavigation = document.getElementById("thread-post-navigation");
        if ($postNavigation) $postNavigation.hidden = true;
        const normalizedQuery = query.trim().toLocaleLowerCase();
        const filteredPosts = posts.filter((post) => {
            if (selectedYear) {
                const postDate = new Date(post.createDate || post.date || post.updateDate || "");
                if (Number.isNaN(postDate.getTime()) || String(postDate.getFullYear()) !== selectedYear) {
                    return false;
                }
            }
            if (!normalizedQuery) return true;
            const categoryName = getThreadCategoryName(post.category, language);
            const searchableText = [
                post.title,
                post.pagename,
                post.pagenameKo,
                post.pageTitle,
                post.pageTitleKo,
                post.description,
                post.content,
                post.category,
                categoryName,
                ...(Array.isArray(post.tags) ? post.tags : []),
            ].filter(Boolean).join(" ").toLocaleLowerCase();
            return searchableText.includes(normalizedQuery);
        });

        if (filteredPosts.length === 0) {
            const $empty = document.createElement("p");
            $empty.className = "thread-feed-empty";
            $empty.textContent = normalizedQuery
                ? language === "ko" ? "검색 결과가 없습니다" : "No results found"
                : selectedYear
                    ? language === "ko" ? `${selectedYear}년 게시글이 없습니다` : `No posts from ${selectedYear}`
                    : language === "ko" ? "게시글이 없습니다" : "No posts";
            $feed.appendChild($empty);
            return;
        }

        let nextPostIndex = 0;
        let observer;
        const $sentinel = document.createElement("div");
        $sentinel.className = "thread-feed-sentinel";
        $sentinel.setAttribute("aria-live", "polite");

        const loadNextPosts = () => {
            const nextPosts = filteredPosts.slice(nextPostIndex, nextPostIndex + pageSize);
            nextPostIndex += nextPosts.length;
            nextPosts.forEach((post) => {
                $feed.insertBefore(
                    createThreadPost(post, language, locale, options, feedURL, folderIndexByPath),
                    $sentinel
                );
            });

            if (nextPostIndex >= filteredPosts.length) {
                observer?.disconnect();
                $sentinel.remove();
            }
        };

        if ("IntersectionObserver" in window) {
            observer = new IntersectionObserver((entries) => {
                if (entries.some((entry) => entry.isIntersecting)) loadNextPosts();
            }, { rootMargin: "400px 0px" });
            activeObserver = observer;
            observer.observe($sentinel);
            $sentinel.textContent = language === "ko" ? "불러오는 중" : "Loading";
        } else {
            const $loadMore = document.createElement("button");
            $loadMore.type = "button";
            $loadMore.className = "thread-load-more";
            $loadMore.textContent = language === "ko" ? "더 보기" : "Load more";
            $loadMore.addEventListener("click", loadNextPosts);
            $sentinel.appendChild($loadMore);
        }

        $feed.appendChild($sentinel);
        loadNextPosts();
    };

    const initialQuery = new URLSearchParams(location.search).get("thread-search") || "";
    const bindSearchControls = () => {
        const $searchForm = document.getElementById("thread-search-form");
        const $searchInput = $searchForm?.querySelector(".thread-search-input");
        if (!$searchForm || !$searchInput) return false;
        if ($searchForm.dataset.threadSearchBound === "true") return true;

        if (selectedYear) {
            let $yearInput = $searchForm.querySelector('input[name="thread-year"]');
            if (!$yearInput) {
                $yearInput = document.createElement("input");
                $yearInput.type = "hidden";
                $yearInput.name = "thread-year";
                $searchForm.appendChild($yearInput);
            }
            $yearInput.value = selectedYear;
        }
        $searchInput.value = initialQuery;
        $searchForm.dataset.threadSearchBound = "true";
        $searchForm.addEventListener("submit", (event) => {
            event.preventDefault();
            renderPosts($searchInput.value);
        });
        return true;
    };

    if (!bindSearchControls()) {
        const searchControlsObserver = new MutationObserver(() => {
            if (bindSearchControls()) searchControlsObserver.disconnect();
        });
        searchControlsObserver.observe(document.documentElement, { childList: true, subtree: true });
    }
    renderPosts(initialQuery);
}

function createThreadPost(post, language, locale, options, feedURL, folderIndexByPath) {
    const $article = document.createElement("article");
    const $header = document.createElement("div");
    const $date = document.createElement("div");
    const $titleHeading = document.createElement("h2");
    const $expandedContent = document.createElement("div");
    const postDate = post.updateDate || post.createDate || post.date;
    const title = language === "ko"
        ? post.pagenameKo || post.pagename || post.title
        : post.pagename || post.title;
    const parsedContent = new DOMParser().parseFromString(post.content || "", "text/html");
    parsedContent.body.querySelectorAll("script, style").forEach((element) => element.remove());
    populateArchiveTextDescriptions(parsedContent.body, language);
    const contentText = parsedContent.body.textContent || "";
    const fullTextLength = contentText.trim() ? contentText.length : 0;
    const showFullArchiveText = parsedContent.body.querySelector(".archive-text") !== null;
    const postURL = new URL(post.url, window.location.origin);
    const { excerpt: $excerpt, hasMore } = createThreadExcerpt(
        parsedContent.body,
        fullTextLength,
        showFullArchiveText
    );
    const $title = document.createElement(hasMore ? "button" : "span");
    const startsWithParagraph = $excerpt.firstElementChild?.tagName === "P";
    prependThreadSunriseMetadata($excerpt, post, language);
    populateThreadBlogUpdateInfo($excerpt);
    prepareThreadVideoMetadata($excerpt, language);
    prepareThreadAudioMetadata($excerpt);
    prepareThreadContent($excerpt, postURL, true);

    $article.className = "thread-post";
    $article.dataset.threadPostUrl = `${postURL.pathname}${postURL.search}${postURL.hash}`;
    $article.dataset.threadExpandable = String(hasMore);
    $header.className = "thread-post-header";
    if (startsWithParagraph) $header.classList.add("thread-post-header-collapsed");
    $date.className = "thread-post-date";
    const categoryParts = getThreadPostCategoryParts(post, language, folderIndexByPath);
    if (categoryParts.length > 0) {
        const $category = document.createElement("span");
        $category.className = "thread-post-category";
        renderThreadCategoryLinks($category, categoryParts);
        $date.append($category);
        if (post.createDate || post.updateDate || post.date) {
            $date.appendChild(document.createTextNode(" "));
        }
    }
    const appendDate = (date, label = "") => {
        const $time = document.createElement("time");
        $time.dateTime = date;
        $time.textContent = `${label}${new Date(date).toLocaleDateString(locale, options)}`;
        $date.appendChild($time);
    };
    if (post.createDate && post.updateDate) {
        appendDate(post.createDate, language === "ko" ? "작성 " : "Created ");
        $date.appendChild(document.createTextNode(" · "));
        appendDate(post.updateDate, language === "ko" ? "수정 " : "Updated ");
    } else if (postDate) {
        appendDate(postDate, post.updateDate ? (language === "ko" ? "수정 " : "Updated ") : "");
    }
    $title.className = "thread-post-title";
    $title.textContent = title || "";
    if (hasMore) {
        $title.type = "button";
        $title.setAttribute("aria-expanded", "false");
    }
    $titleHeading.className = "thread-post-title-heading";
    $titleHeading.appendChild($title);
    $header.append($titleHeading, $date);
    $expandedContent.className = "thread-post-full-content";
    $expandedContent.hidden = true;
    $article.append($header, $excerpt, $expandedContent);

    let expanded = false;
    let contentLoaded = false;
    let loadingContent = false;
    let $toggle;
    const loadExpandedContent = async () => {
        if (contentLoaded || loadingContent) return;
        loadingContent = true;
        $expandedContent.textContent = language === "ko" ? "불러오는 중" : "Loading";

        try {
            const postURL = new URL(post.url, window.location.origin);
            const response = await fetch(postURL);
            if (!response.ok) {
                throw new Error(`Fetch failed: ${response.status} ${response.statusText}`);
            }

            const sourceDocument = new DOMParser().parseFromString(await response.text(), "text/html");
            const sourceContent = sourceDocument.querySelector(
                "#image-container, #video-box, .main-content, #page-content-wrapper"
            );
            if (!sourceContent) throw new Error("Post content was not found");

            const importedContent = document.importNode(sourceContent, true);
            populateArchiveTextDescriptions(importedContent, language);
            if (importedContent.id === "image-container") {
                importedContent.classList.add("thread-post-image-container");
            }
            if (importedContent.id === "video-box") {
                importedContent.classList.add("thread-post-video-box");
            }
            const $nomiation = importedContent.querySelector("#nomiation");
            const $address = importedContent.querySelector("#address");
            if ($nomiation) {
                $nomiation.textContent = language === "ko"
                    ? $nomiation.dataset.nomiationKo || ""
                    : $nomiation.dataset.nomiation || "";
            }
            if ($address) {
                $address.textContent = language === "ko"
                    ? $address.dataset.addressKo || ""
                    : $address.dataset.address || "";
            }
            importedContent.removeAttribute("id");
            populateThreadBlogUpdateInfo(importedContent);
            prepareThreadVideoMetadata(importedContent, language);
            prepareThreadAudioMetadata(importedContent);
            prepareThreadContent(importedContent, postURL);
            $expandedContent.replaceChildren(importedContent);
            contentLoaded = true;
            if (expanded) $excerpt.remove();
        } catch (error) {
            console.error("Unable to load expanded post content", error);
            $expandedContent.textContent = language === "ko"
                ? "게시글 내용을 불러오지 못했습니다."
                : "Unable to load the post content.";
        } finally {
            loadingContent = false;
        }
    };
    const toggleExpanded = () => {
        expanded = !expanded;
        $header.classList.toggle("thread-post-header-collapsed", !expanded && startsWithParagraph);
        if (expanded) {
            $article.removeAttribute("data-thread-return-to-preview");
            $excerpt.querySelectorAll("video, audio").forEach((media) => media.pause());
            if (contentLoaded) $excerpt.remove();
            $expandedContent.hidden = false;
            loadExpandedContent();
            updateThreadPostNavigation($article, true);
            history.replaceState(history.state, "", $article.dataset.threadPostUrl);
        } else {
            $expandedContent.hidden = true;
            $article.insertBefore($excerpt, $expandedContent);
            $expandedContent.querySelectorAll("video, audio").forEach((media) => media.pause());
            updateThreadPostNavigation($article, false);
            const $activePost = document.querySelector(".thread-post[data-thread-active='true']");
            history.replaceState(history.state, "", $activePost?.dataset.threadPostUrl || feedURL);
            const shouldReturnToPreview = $article.dataset.threadReturnToPreview === "true";
            $article.removeAttribute("data-thread-return-to-preview");
            if (shouldReturnToPreview) {
                requestAnimationFrame(() => {
                    const scrollOffset = $article.getBoundingClientRect().bottom - window.innerHeight + 100;
                    window.scrollBy({ top: scrollOffset, behavior: "smooth" });
                });
            } else if (window.matchMedia("(max-width: 960px)").matches) {
                requestAnimationFrame(() => {
                    $article.scrollIntoView({ behavior: "smooth", block: "nearest" });
                });
            }
        }

        const label = expanded
            ? language === "ko" ? "접기" : "Show less"
            : language === "ko" ? "더보기" : "Read more";
        $title.setAttribute("aria-expanded", String(expanded));
        if ($toggle) {
            $toggle.textContent = label;
            $toggle.setAttribute("aria-expanded", String(expanded));
        }
    };

    $article.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)) return;
        const $image = event.target.closest("img");
        if (!$image) return;
        event.stopPropagation();
        focusImg($image);
    }, true);

    if (hasMore) {
        $title.addEventListener("click", toggleExpanded);
        $article.addEventListener("click", (event) => {
            if (!(event.target instanceof Element)) return;
            if (event.target.closest("a, button, video, audio, img, input, select, textarea")) return;
            toggleExpanded();
        });

        $toggle = document.createElement("button");
        $toggle.type = "button";
        $toggle.className = "thread-post-toggle";
        $toggle.textContent = language === "ko" ? "더보기" : "Read more";
        $toggle.setAttribute("aria-expanded", "false");
        $toggle.addEventListener("click", toggleExpanded);
        $article.appendChild($toggle);
    }

    return $article;
}

function updateThreadPostNavigation($article, expanded) {
    const $navigation = document.getElementById("thread-post-navigation");
    if (!$navigation) return;

    if (expanded) {
        document.querySelectorAll(".thread-post[data-thread-active='true']").forEach((post) => {
            post.removeAttribute("data-thread-active");
        });
        $article.dataset.threadExpanded = "true";
        $article.dataset.threadActive = "true";
        $navigation.hidden = false;
        return;
    }

    $article.removeAttribute("data-thread-expanded");
    if ($article.dataset.threadActive !== "true") return;

    $article.removeAttribute("data-thread-active");
    const expandedPosts = Array.from(document.querySelectorAll(".thread-post[data-thread-expanded='true']"));
    const $nextActivePost = expandedPosts[expandedPosts.length - 1];
    if ($nextActivePost) {
        $nextActivePost.dataset.threadActive = "true";
    } else {
        $navigation.hidden = true;
    }
}

function createThreadExcerpt(sourceContent, fullTextLength, showFullText = false) {
    const textLimit = 240;
    const mediaCount = sourceContent.querySelectorAll("img, video").length;
    const truncateText = !showFullText && fullTextLength > textLimit;
    const mediaLimit = !truncateText && mediaCount > 1 ? 1 : Infinity;
    const $excerpt = document.createElement("div");
    $excerpt.className = "thread-post-excerpt main-content";
    let textLength = 0;
    let copiedMediaCount = 0;
    let stopped = false;
    let hasMore = truncateText;
    let lastCopiedContentType;
    let lastCopiedTextNode;

    const copyNode = (sourceNode, targetNode) => {
        if (stopped) return;
        if (sourceNode.nodeType === Node.TEXT_NODE) {
            const text = sourceNode.nodeValue || "";
            const remaining = truncateText ? textLimit - textLength : text.length;
            if (remaining <= 0) {
                stopped = true;
                hasMore = true;
                return;
            }

            const previewText = text.slice(0, remaining);
            const $previewText = document.createTextNode(previewText);
            targetNode.appendChild($previewText);
            if (previewText.trim()) {
                lastCopiedContentType = "text";
                lastCopiedTextNode = $previewText;
            }
            textLength += previewText.length;
            if (previewText.length < text.length || (truncateText && textLength >= textLimit)) {
                stopped = true;
                hasMore = true;
            }
            return;
        }
        if (sourceNode.nodeType !== Node.ELEMENT_NODE) return;

        const tagName = sourceNode.tagName.toLowerCase();
        if (tagName === "script" || tagName === "style") return;
        if (tagName === "img" || tagName === "video") {
            if (copiedMediaCount >= mediaLimit) {
                stopped = true;
                hasMore = true;
                return;
            }
            copiedMediaCount++;
            lastCopiedContentType = "media";
            lastCopiedTextNode = null;
        }

        const $clone = sourceNode.cloneNode(false);
        targetNode.appendChild($clone);
        Array.from(sourceNode.childNodes).forEach((childNode) => copyNode(childNode, $clone));
    };

    Array.from(sourceContent.childNodes).forEach((childNode) => copyNode(childNode, $excerpt));
    if (hasMore && lastCopiedContentType === "text" && lastCopiedTextNode) {
        lastCopiedTextNode.nodeValue += "...";
    }
    return { excerpt: $excerpt, hasMore };
}

function prependThreadSunriseMetadata(excerpt, post, language) {
    if (post.category !== "sunrise") return;

    const values = language === "ko"
        ? [post.nomiationKo, post.addressKo]
        : [post.nomiation, post.address];
    const metadata = document.createDocumentFragment();
    values.forEach((value) => {
        if (typeof value !== "string" || !value.trim()) return;
        const paragraph = document.createElement("p");
        paragraph.textContent = value;
        metadata.appendChild(paragraph);
    });
    if (metadata.hasChildNodes()) excerpt.insertBefore(metadata, excerpt.firstChild);
}

function populateThreadBlogUpdateInfo(content) {
    const updateInfoElements = content.querySelectorAll("#blog-update-info");
    if (updateInfoElements.length === 0) return;

    const cachedDate = localStorage.getItem("lastUpdateDate");
    const loadingText = localStorage.getItem("lang") === "ko"
        ? "정보를 가져오는 중"
        : "Fetching the information";
    updateInfoElements.forEach((element) => {
        element.textContent = cachedDate || loadingText;
    });

    loadThreadBlogUpdateTimestamp().then((timestamp) => {
        const date = formatToLongDate(timestamp);
        updateInfoElements.forEach((element) => {
            element.textContent = date;
        });
    }).catch(() => {
        if (cachedDate) return;
        const fallback = localStorage.getItem("lang") === "ko" ? "알 수 없음" : "Unknown";
        updateInfoElements.forEach((element) => {
            element.textContent = fallback;
        });
    });
}

function prepareThreadContent(content, postURL, preview = false) {
    content.querySelectorAll("script").forEach((script) => script.remove());
    content.querySelectorAll("svg title").forEach((title) => title.remove());
    const contentElements = [content, ...content.querySelectorAll("*")];
    contentElements.forEach((element) => {
        Array.from(element.attributes).forEach((attribute) => {
            const attributeName = attribute.name.toLowerCase();
            if (attributeName === "title" || attributeName.startsWith("on")) {
                element.removeAttribute(attribute.name);
            }
        });
        ["src", "poster", "href"].forEach((attributeName) => {
            const value = element.getAttribute(attributeName);
            if (!value) return;

            try {
                const resolvedURL = new URL(value, postURL);
                const allowedProtocols = attributeName === "href"
                    ? ["http:", "https:", "mailto:", "tel:"]
                    : ["http:", "https:", "data:"];
                if (allowedProtocols.includes(resolvedURL.protocol)) {
                    element.setAttribute(attributeName, resolvedURL.href);
                    if (attributeName === "href" && element.tagName.toLowerCase() === "a") {
                        const isExternalURL = ["http:", "https:"].includes(resolvedURL.protocol)
                            && resolvedURL.origin !== window.location.origin;
                        if (isExternalURL) element.dataset.threadExternalLink = "true";
                        else element.removeAttribute("data-thread-external-link");
                    }
                } else {
                    element.removeAttribute(attributeName);
                }
            } catch (error) {
                console.error("Unable to resolve post asset URL", error);
                element.removeAttribute(attributeName);
            }
        });
    });

    content.querySelectorAll("img").forEach((image) => {
        image.style.removeProperty("height");
        image.loading = "lazy";
    });
    content.querySelectorAll("video").forEach((video) => {
        video.controls = true;
        video.playsInline = true;
        video.preload = preview ? "auto" : "metadata";
        video.load();
    });
}

function prepareThreadVideoMetadata(content, language) {
    content.querySelectorAll(".archive-video").forEach((video) => {
        const renderMetadata = () => {
            if (video.dataset.threadMetadataRendered === "true") return;
            video.dataset.threadMetadataRendered = "true";

            const $descriptionBox = document.createElement("div");
            const $nameBox = document.createElement("div");
            const $shootingDescriptionBox = document.createElement("div");
            $descriptionBox.className = "video-description-box";
            $nameBox.className = "video-name-desc-box";
            $shootingDescriptionBox.className = "video-shooting-desc-box";

            const name = language === "ko" ? video.dataset.nameKo : video.dataset.name;
            const place = language === "ko" ? video.dataset.placeKo : video.dataset.place;
            const device = language === "ko" ? video.dataset.deviceKo : video.dataset.device;
            const description = language === "ko" ? video.dataset.descKo : video.dataset.desc;
            let date;
            if (video.dataset.date) {
                date = new Date(video.dataset.date).toLocaleDateString(
                    language === "ko" ? "ko-KR" : "en-US",
                    { year: "numeric", month: "long", day: "numeric", weekday: "long" }
                );
            }

            const duration = video.duration;
            const runningTime = `${Math.floor(duration / 60)}:${String(Math.floor(duration % 60)).padStart(2, "0")}`;

            if (place) {
                const $place = document.createElement("div");
                $place.textContent = place;
                $descriptionBox.appendChild($place);
            }
            if (name) {
                const $name = document.createElement("div");
                $name.textContent = name;
                $nameBox.appendChild($name);
            }
            if (description) {
                const $description = document.createElement("div");
                $description.textContent = description;
                $nameBox.appendChild($description);
            }
            if (date) {
                const $date = document.createElement("div");
                $date.textContent = `${date}, `;
                $shootingDescriptionBox.appendChild($date);
            }
            if (device) {
                const $device = document.createElement("div");
                $device.textContent = `${device}, `;
                $shootingDescriptionBox.appendChild($device);
            }
            if (runningTime) {
                const $runningTime = document.createElement("div");
                $runningTime.textContent = runningTime;
                $shootingDescriptionBox.appendChild($runningTime);
            }

            $descriptionBox.append($nameBox, $shootingDescriptionBox);
            video.after($descriptionBox);
        };

        video.addEventListener("loadedmetadata", renderMetadata, { once: true });
        if (video.readyState >= HTMLMediaElement.HAVE_METADATA) renderMetadata();
    });
}

function prepareThreadAudioMetadata(content) {
    content.querySelectorAll("audio.archive-audio").forEach((audio) => {
        if (audio.dataset.threadMetadataRendered === "true") return;
        audio.dataset.threadMetadataRendered = "true";
        audio.removeAttribute("controls");
    });
}

function getThreadCategoryName(category, language) {
    const categories = {
        projects: ["프로젝트", "Projects"],
        code: ["프로그래밍", "Programming"],
        daily: ["일상", "Daily"],
        archive: ["아카이브", "Archive"],
        sunrise: ["해맞이", "Sunrise"],
    };
    return categories[category]?.[language === "ko" ? 0 : 1] || String(category || "");
}

function isFolderIndexPost(post) {
    const pathname = new URL(post.url, window.location.origin).pathname;
    return pathname.endsWith("/") || pathname.endsWith("/index.html");
}

function isArchiveFolderIndex(post) {
    if (post.category !== "archive" || !isFolderIndexPost(post)) return false;
    const pathname = new URL(post.url, window.location.origin).pathname;
    const folderPath = pathname.replace(/\/index\.html$/, "").replace(/\/+$/, "");
    return folderPath.startsWith("/archive/") && folderPath !== "/archive";
}

function getThreadFolderIndexNames(posts) {
    const folderIndexByPath = new Map();
    posts.forEach((post) => {
        const pathname = new URL(post.url, window.location.origin).pathname;
        if (!pathname.endsWith("/") && !pathname.endsWith("/index.html")) return;
        const folderPath = pathname
            .replace(/\/index\.html$/, "")
            .replace(/\/+$/, "")
            .split("/")
            .map((segment) => segment ? decodeURIComponent(segment) : "")
            .join("/");
        if (folderPath) folderIndexByPath.set(folderPath, post);
    });
    return folderIndexByPath;
}

function getThreadPostCategoryParts(post, language, folderIndexByPath) {
    if (!post.category) return [];
    const category = getThreadCategoryName(post.category, language);
    const parts = [{
        label: category,
        href: getThreadCategorySegmentHref(post.category, [], folderIndexByPath, language),
    }];
    const pathname = new URL(post.url, window.location.origin).pathname;
    const pathSegments = pathname
        .split("/")
        .filter(Boolean)
        .map((segment) => decodeURIComponent(segment));
    const isFolderIndex = pathname.endsWith("/") || pathname.endsWith("/index.html");
    const folderSegments = pathSegments[0] === post.category
        ? pathSegments.slice(1, isFolderIndex && !pathname.endsWith("/index.html") ? undefined : -1)
            .filter((segment) => segment !== "en")
        : [];
    const subcategory = language === "ko"
        ? post.subcategoryKo || post.subcategory
        : post.subcategory || post.subcategoryKo;
    let folderPath = `/${post.category}`;
    folderSegments.forEach((segment, index) => {
        folderPath += `/${segment}`;
        const localizedFolderPath = language === "en" ? `${folderPath}/en` : folderPath;
        const folderIndex = folderIndexByPath.get(localizedFolderPath) || folderIndexByPath.get(folderPath);
        const displayedName = language === "ko"
            ? folderIndex?.pagenameKo || folderIndex?.pagename || folderIndex?.title
            : folderIndex?.pagename || folderIndex?.pagenameKo || folderIndex?.title;
        let label;
        if (displayedName) {
            const categoryPrefix = category.toLocaleLowerCase();
            const remainder = displayedName.slice(category.length);
            if (
                displayedName.toLocaleLowerCase().startsWith(categoryPrefix)
                && /^[\s·]/.test(remainder)
            ) {
                const folderName = remainder.replace(/^[\s·]+/, "");
                if (folderName) label = folderName;
            }
            if (!label) label = displayedName;
        }
        if (!label) label = index === 0 && subcategory ? subcategory : segment;
        parts.push({
            label,
            href: getThreadCategorySegmentHref(
                post.category,
                folderSegments.slice(0, index + 1),
                folderIndexByPath,
                language
            ),
        });
    });
    return parts.filter(({ label }) => label);
}
