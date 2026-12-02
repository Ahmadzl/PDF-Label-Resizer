
// ==========================================
// PDF Label Resizer
// ==========================================

pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

// Application settings
const SETTINGS = {
    labelWidth: 100,
    labelHeight: 200,
    renderScale: 3
};

// ==========================================
// HTML Elements
// ==========================================

const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");

const progressSection = document.getElementById("progressSection");
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const progressPercent = document.getElementById("progressPercent");

const resultSection = document.getElementById("resultSection");
const resultMessage = document.getElementById("resultMessage");
const downloadButton = document.getElementById("downloadButton");

const errorSection = document.getElementById("errorSection");
const errorMessage = document.getElementById("errorMessage");

let generatedPdfUrl = null;
let generatedFileName = "converted_labels.pdf";

// ==========================================
// Drag and Drop
// ==========================================

dropZone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropZone.classList.add("drag-over");
});

dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("drag-over");
});

dropZone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropZone.classList.remove("drag-over");

    const files = Array.from(event.dataTransfer.files);

    const pdfFiles = files.filter(file =>
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf")
    );

    if (pdfFiles.length !== 1) {
        showError("Please select one PDF file at a time.");
        return;
    }

    processPdf(pdfFiles[0]);
});

// ==========================================
// Browse File
// ==========================================

fileInput.addEventListener("change", (event) => {
    const file = event.target.files[0];

    if (file) {
        processPdf(file);
    }

    fileInput.value = "";
});

// ==========================================
// Process PDF
// ==========================================

async function processPdf(file) {

    resetInterface();

    if (!file.name.toLowerCase().endsWith(".pdf")) {
        showError("The selected file is not a PDF.");
        return;
    }

    try {

        showProgress();
        progressText.textContent = "Reading PDF...";

        const arrayBuffer = await file.arrayBuffer();

        const pdf = await pdfjsLib.getDocument({
            data: new Uint8Array(arrayBuffer)
        }).promise;

        const { jsPDF } = window.jspdf;

        const outputPdf = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: [
                SETTINGS.labelWidth,
                SETTINGS.labelHeight
            ],
            compress: true
        });

        // Process every original PDF page
        for (let pageNumber = 1;
             pageNumber <= pdf.numPages;
             pageNumber++) {

            progressText.textContent =
                `Processing page ${pageNumber} of ${pdf.numPages}...`;

            const page = await pdf.getPage(pageNumber);

            // Get the original page dimensions
            const originalViewport = page.getViewport({
                scale: 1
            });

            // Render the complete original page
            const viewport = page.getViewport({
                scale: SETTINGS.renderScale
            });

            const canvas = document.createElement("canvas");

            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);

            const context = canvas.getContext("2d", {
                alpha: false
            });

            context.fillStyle = "#FFFFFF";

            context.fillRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

            await page.render({
                canvasContext: context,
                viewport: viewport,
                background: "rgb(255,255,255)"
            }).promise;

            // Add a new page for every original page
            if (pageNumber > 1) {
                outputPdf.addPage(
                    [
                        SETTINGS.labelWidth,
                        SETTINGS.labelHeight
                    ],
                    "portrait"
                );
            }

            // Calculate proportional resizing
            const originalWidth = originalViewport.width;
            const originalHeight = originalViewport.height;

            const scale = Math.min(
                SETTINGS.labelWidth / originalWidth,
                SETTINGS.labelHeight / originalHeight
            );

            const imageWidth = originalWidth * scale;
            const imageHeight = originalHeight * scale;

            // Center the complete page without cropping
            const x = (SETTINGS.labelWidth - imageWidth) / 2;
            const y = (SETTINGS.labelHeight - imageHeight) / 2;

            const imageData = canvas.toDataURL(
                "image/jpeg",
                0.98
            );

            outputPdf.addImage(
                imageData,
                "JPEG",
                x,
                y,
                imageWidth,
                imageHeight,
                undefined,
                "FAST"
            );

            // Update progress
            const percentage = Math.round(
                pageNumber / pdf.numPages * 100
            );

            updateProgress(percentage);

            // Release memory
            canvas.width = 0;
            canvas.height = 0;

            page.cleanup();
        }

        progressText.textContent = "Preparing output PDF...";

        // Generate final PDF
        const pdfBlob = outputPdf.output("blob");

        generatedPdfUrl = URL.createObjectURL(pdfBlob);

        const originalName = file.name.replace(/\.pdf$/i, "");

        generatedFileName =
            originalName + "_100x200mm.pdf";

        // Show result
        progressSection.classList.add("hidden");
        resultSection.classList.remove("hidden");

        resultMessage.textContent =
            `${pdf.numPages} page(s) successfully resized to 100 × 200 mm.`;

        downloadPdf();

    } catch (error) {

        console.error(error);

        showError(
            error.message || "An error occurred during conversion."
        );
    }
}

// ==========================================
// Progress
// ==========================================

function showProgress() {
    progressSection.classList.remove("hidden");
    updateProgress(0);
}

function updateProgress(percentage) {

    progressBar.style.width = percentage + "%";
    progressPercent.textContent = percentage + "%";
}

// ==========================================
// Reset Interface
// ==========================================

function resetInterface() {

    resultSection.classList.add("hidden");
    errorSection.classList.add("hidden");
    progressSection.classList.add("hidden");

    progressBar.style.width = "0%";

    if (generatedPdfUrl) {
        URL.revokeObjectURL(generatedPdfUrl);
        generatedPdfUrl = null;
    }
}

// ==========================================
// Error Message
// ==========================================

function showError(message) {

    progressSection.classList.add("hidden");
    resultSection.classList.add("hidden");
    errorSection.classList.remove("hidden");

    errorMessage.textContent = message;
}

// ==========================================
// Download PDF
// ==========================================

function downloadPdf() {

    if (!generatedPdfUrl) {
        return;
    }

    const link = document.createElement("a");

    link.href = generatedPdfUrl;
    link.download = generatedFileName;

    document.body.appendChild(link);

    link.click();

    link.remove();
}

downloadButton.addEventListener("click", downloadPdf);
