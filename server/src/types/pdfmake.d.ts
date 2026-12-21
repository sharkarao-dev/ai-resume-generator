// pdfmake ships no types. Only what this project uses is declared, so the compiler checks
// those calls; the document definition is typed in services/resume-pdf.layout.ts.
declare module "pdfmake" {
  interface OutputDocument {
    getBuffer(): Promise<Buffer>;
  }
  interface PdfMake {
    setFonts(
      fonts: Record<string, Record<"normal" | "bold" | "italics" | "bolditalics", string>>,
    ): void;
    setUrlAccessPolicy(policy: (url: string) => boolean): void;
    setLocalAccessPolicy(policy: (path: string) => boolean): void;
    createPdf(definition: object): OutputDocument;
  }
  const pdfmake: PdfMake;
  export default pdfmake;
}
