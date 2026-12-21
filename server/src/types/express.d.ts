declare global {
  namespace Express {
    interface Request {
      /** The logged-in user, set by the authenticateUser middleware. */
      user?: {
        id: string;
        name: string;
        email: string;
        role: "user" | "admin";
      };
    }
  }
}

export {};
