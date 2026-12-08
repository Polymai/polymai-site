(function () {
  const root = window.Polymai;
  const releaseBucket = "app684-teams-releases";
  const releases = {
    teams: {
      folder: "1.0.223",
      filename: "polymai-m365.sppkg",
      sha256: "1b75357e49851ad88ac5b242fc3e57a60d87d7a625fb3816e74bac1e52a916e3",
    },
    connect: {
      folder: "1.0.223",
      filename: "Polymai-Connect-2.3.2-windows-x64.zip",
      sha256: "6b80a4ecdaaa6128b372331436315d4eba1505b9dda4cf4ff43fe60e2f5e1802",
    },
  };

  async function recordDownload(sha256) {
    try {
      const { error } = await root.auth.getClient().rpc("app684_record_release_download", {
        p_event_id: crypto.randomUUID(),
        p_sha256: sha256,
      });
      if (error) throw error;
    } catch {
      console.warn("Download statistics could not be recorded.");
    }
  }

  function init() {
    const buttons = document.querySelectorAll("#teams-downloads [data-release]");
    const status = document.getElementById("releaseStatus");

    async function download(button) {
      const file = releases[button.dataset.release];
      buttons.forEach((item) => { item.disabled = true; });
      status.textContent = "Downloading and verifying " + file.filename + "…";
      try {
        if (!await root.auth.getAccessToken()) {
          window.location.assign(root.auth.pageUrl("login.html"));
          return;
        }
        const { data, error } = await root.auth.getClient().storage
          .from(releaseBucket).download(file.folder + "/" + file.filename);
        if (error || !data) throw new Error("The release file is unavailable. Try again or contact info@polymai.com.");
        const digest = await crypto.subtle.digest("SHA-256", await data.arrayBuffer());
        const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
        if (hash !== file.sha256) throw new Error("The file did not pass its integrity check. Contact info@polymai.com.");
        const url = URL.createObjectURL(data);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.filename;
        document.body.append(link);
        try {
          link.click();
        } finally {
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        }
        status.textContent = "Verified. Your download is ready.";
        void recordDownload(hash);
      } catch (error) {
        status.textContent = error instanceof Error ? error.message : "The download failed. Please try again.";
      } finally {
        buttons.forEach((item) => { item.disabled = false; });
      }
    }

    buttons.forEach((button) => {
      button.disabled = false;
      button.addEventListener("click", () => download(button));
    });
  }

  root.releaseDownloads = { init };
})();
