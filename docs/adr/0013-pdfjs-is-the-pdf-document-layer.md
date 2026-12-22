# PDF.js is the PDF document layer

Writingi uses its existing PDF.js dependency as the sole layer for PDF rendering, text extraction and selection, outlines, native annotations, and serialization. This avoids a second PDF model and conversion boundary; dedicated PDF editing libraries remain an option only if PDF.js cannot meet a later, verified requirement.
