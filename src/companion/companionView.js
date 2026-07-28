const mountDefinitions = Object.freeze([
  {
    pageSelector: '[data-page="home"]',
    anchorSelector: ".button-list",
    variant: "home",
  },
  {
    pageSelector: '[data-page="result"]',
    anchorSelector: "#roll-status",
    variant: "result",
  },
  {
    pageSelector: '[data-page="confirmation"]',
    anchorSelector: ".confirmation-summary",
    variant: "confirmation",
  },
]);

function createMount(documentRef, definition) {
  const page = documentRef.querySelector(definition.pageSelector);
  if (!page) return null;

  const container = documentRef.createElement("aside");
  const asset = documentRef.createElement("img");
  const message = documentRef.createElement("p");
  const liveText = documentRef.createElement("span");

  container.className = `companion companion--${definition.variant}`;
  container.hidden = true;
  container.setAttribute("aria-label", "吉娃娃小伙伴");
  container.setAttribute("data-companion", definition.variant);

  asset.className = "companion__asset";
  asset.alt = "";
  asset.hidden = true;
  asset.setAttribute("data-companion-asset", "");

  message.className = "companion__message";
  message.setAttribute("aria-hidden", "true");
  message.setAttribute("data-companion-message", "");

  liveText.className = "visually-hidden";
  liveText.setAttribute("data-companion-live", "");

  container.append(asset, message, liveText);
  page.insertBefore(
    container,
    page.querySelector(definition.anchorSelector),
  );

  asset.addEventListener("error", () => {
    asset.hidden = true;
    container.hidden = true;
    container.dataset.failedAsset =
      asset.getAttribute("src") ?? "";
  });

  return {
    asset,
    container,
    liveText,
    message,
    variant: definition.variant,
  };
}

function hideMount(mount) {
  mount.container.hidden = true;
  mount.asset.hidden = true;
  mount.liveText.textContent = "";
}

function renderMount(mount, presentation) {
  const asset = presentation?.asset;
  const message = presentation?.message;
  const src =
    (asset?.kind === "gif" || asset?.kind === "image") &&
    typeof asset.src === "string"
      ? asset.src
      : "";

  if (!src || !message) {
    hideMount(mount);
    return;
  }

  if (mount.container.dataset.failedAsset === src) {
    hideMount(mount);
    return;
  }

  const animation = String(presentation.animation ?? "breathe")
    .replace(/[^a-z0-9-]/gi, "")
    .toLowerCase();
  const animationClass =
    typeof presentation.animationClass === "string" &&
    /^companion--animation-[a-z0-9-]+$/.test(
      presentation.animationClass,
    )
      ? presentation.animationClass
      : `companion--animation-${animation}`;

  if (mount.asset.getAttribute("src") !== src) {
    delete mount.container.dataset.failedAsset;
    mount.asset.setAttribute("src", src);
  }

  mount.asset.hidden = false;
  mount.message.textContent = message;
  mount.liveText.textContent =
    presentation.accessibilityText ?? `${asset.alt ?? ""}。${message}`;
  mount.liveText.setAttribute(
    "aria-live",
    presentation.ariaLive === "off" ? "off" : "polite",
  );
  mount.container.dataset.state = presentation.state ?? "gentleError";
  mount.container.className =
    `companion companion--${mount.variant} ${animationClass}`;
  mount.container.hidden = false;
}

function createInertView() {
  return Object.freeze({
    render() {},
    hide() {},
    getContainers() {
      return [];
    },
  });
}

export function createCompanionView(options = {}) {
  try {
    const documentRef = options.documentRef ?? globalThis.document;
    if (!documentRef?.createElement) return createInertView();

    const mounts = mountDefinitions
      .map((definition) => createMount(documentRef, definition))
      .filter(Boolean);
    if (mounts.length === 0) return createInertView();

    return Object.freeze({
      render(presentation) {
        try {
          mounts.forEach((mount) => renderMount(mount, presentation));
        } catch {
          mounts.forEach(hideMount);
        }
      },

      hide() {
        mounts.forEach(hideMount);
      },

      getContainers() {
        return mounts.map((mount) => mount.container);
      },
    });
  } catch {
    return createInertView();
  }
}
