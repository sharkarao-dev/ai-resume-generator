import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { buildOpenApiDocument } from "../docs/openapi.js";

/** Serves the interactive docs at /api/docs and the raw document at /api/docs/openapi.json. */
export function createDocsRouter() {
  const router = Router();
  const document = buildOpenApiDocument();

  router.get("/openapi.json", (_req, res) => {
    res.json(document);
  });
  router.use(
    "/",
    swaggerUi.serve,
    swaggerUi.setup(document, {
      customSiteTitle: "AI Resume Builder API docs",
      swaggerOptions: {
        // Keeps the token after a page reload. It stays in this browser's local storage.
        persistAuthorization: true,
        // Never send the document to the public swagger.io validator.
        validatorUrl: null,
      },
    }),
  );

  return router;
}
