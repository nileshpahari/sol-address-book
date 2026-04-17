import { Router } from "express";
import { addContact, getContacts, getContactById, updateContact, deleteContact, deriveAta, verifyOwnership, derivePda} from "./controllers";

export const router = Router();

// POST /api/contacts — Add a contact
router.post("/contacts", addContact);

// GET /api/contacts — List all contacts
router.get("/contacts", getContacts);

// GET /api/contacts/:id — Get a contact by ID
router.get("/contacts/:id", getContactById);

// PUT /api/contacts/:id — Update a contact's name
router.put("/contacts/:id", updateContact);

// DELETE /api/contacts/:id — Delete a contact
router.delete("/contacts/:id", deleteContact);

// POST /api/contacts/:id/derive-ata — Derive Associated Token Account for a contact
router.post("/contacts/:id/derive-ata", deriveAta);

// POST /api/verify-ownership — Verify ed25519 signature
router.post("/verify-ownership", verifyOwnership);

// POST /api/derive-pda — Derive a PDA
router.post("/derive-pda", derivePda);

