const MINDAR_COMPILER_URL =
  "https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image.prod.js";

type MindARCompilerInstance = {
  compileImageTargets: (
    images: HTMLImageElement[],
    progressCallback: (progress: number) => void,
  ) => Promise<unknown>;
  exportData: () => Uint8Array;
};

type MindARGlobal = {
  IMAGE?: {
    Compiler?: new () => MindARCompilerInstance;
  };
};

let loadPromise: Promise<new () => MindARCompilerInstance> | null = null;

function loadMindARCompilerClass(): Promise<new () => MindARCompilerInstance> {
  if (typeof window === "undefined") {
    return Promise.reject(
      new Error("MindAR compiler can only run in the browser."),
    );
  }

  const existing = (window as unknown as { MINDAR?: MindARGlobal }).MINDAR
    ?.IMAGE?.Compiler;
  if (existing) {
    return Promise.resolve(existing);
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.type = "module";
    script.src = MINDAR_COMPILER_URL;

    script.onload = () => {
      const loadedCompiler = (
        window as unknown as { MINDAR?: MindARGlobal }
      ).MINDAR?.IMAGE?.Compiler;
      if (loadedCompiler) {
        resolve(loadedCompiler);
      } else {
        loadPromise = null;
        reject(new Error("MindAR compiler failed to initialize."));
      }
    };

    script.onerror = () => {
      loadPromise = null;
      reject(
        new Error(
          "Could not load the image compiler. Check your internet connection and try again.",
        ),
      );
    };

    document.head.appendChild(script);
  });

  return loadPromise;
}

function loadHtmlImage(
  url: string,
  crossOrigin?: string,
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = crossOrigin;
    }
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("Could not decode the selected image."));
    img.src = url;
  });
}

async function compileImagesToMindBlob(
  images: HTMLImageElement[],
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const CompilerClass = await loadMindARCompilerClass();
  const compiler = new CompilerClass();

  onProgress?.(0);
  await compiler.compileImageTargets(images, (progress: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(progress)));
    onProgress?.(clamped);
  });

  const exported = compiler.exportData();
  const copiedBytes = new Uint8Array(exported);
  onProgress?.(100);

  return new Blob([copiedBytes], { type: "application/octet-stream" });
}

export async function compileImageToMindBlob(
  imageFile: File,
  onProgress: (percent: number) => void,
): Promise<Blob> {
  const objectUrl = URL.createObjectURL(imageFile);

  try {
    const img = await loadHtmlImage(objectUrl);
    return await compileImagesToMindBlob([img], onProgress);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compileImageUrlsToMindBlob(
  imageUrls: string[],
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const images: HTMLImageElement[] = [];
  for (const url of imageUrls) {
    images.push(await loadHtmlImage(url, "anonymous"));
  }
  return await compileImagesToMindBlob(images, onProgress);
}
