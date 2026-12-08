(function () {
  const root = window.Polymai;
  const releaseBucket = "app684-teams-releases";
  async function currentPackages() {
    const { data, error } = await root.auth.getClient().rpc("app684_current_m365_release");
    if (error || !data) throw new Error("The current downloads could not be loaded. Please try again.");
    const version = /^\d+\.\d+\.\d+$/;
    const digest = /^[a-f0-9]{64}$/;
    if (!version.test(data.teams_version) || !version.test(data.connect_version) ||
        !digest.test(data.teams_sha256) || !digest.test(data.connect_sha256)) {
      throw new Error("Invalid release details. Please try again.");
    }
    const folder = data.teams_version;
    return {
      teams: { version: folder, folder, filename: "polymai-m365.sppkg", sha256: data.teams_sha256 },
      connect: { version: data.connect_version, folder, filename: "Polymai-Connect-" + data.connect_version + "-windows-x64.zip", sha256: data.connect_sha256 },
    };
  }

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

    if (!buttons.length) return;
    function showVersions(packages) {
      document.querySelectorAll("[data-package-version]").forEach((label) => {
        label.textContent = packages[label.dataset.packageVersion].version;
      });
    }
    currentPackages().then(showVersions).catch((error) => { status.textContent = error.message; });

    async function download(button) {
      buttons.forEach((item) => { item.disabled = true; });
      status.textContent = "Checking the current release…";
      try {
        if (!await root.auth.getAccessToken()) {
          window.location.assign(root.auth.pageUrl("login.html"));
          return;
        }
        const packages = await currentPackages();
        showVersions(packages);
        const file = packages[button.dataset.release];
        status.textContent = "Downloading and verifying " + file.filename + "…";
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
