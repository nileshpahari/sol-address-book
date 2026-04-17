import type { Request, Response } from "express";
import { PublicKey } from "@solana/web3.js";
import bs58 from "bs58"
import nacl from "tweetnacl";

const TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const ASSOCIATED_TOKEN_PROGRAM_ID = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";

let contactId = 1;

interface Contact {
	id: number;
	name: string;
	address: string;
	type: "wallet" | "pda";
	createdAt: string;
}

const contacts: Map<number, Contact> = new Map();
const addresses: Set<string> = new Set();

const parsePubkey = (address: string): PublicKey | null => {
	try {
		return new PublicKey(address);
	} catch {
		return null;
	}
}

export const addContact = (req: Request, res: Response) => {
	const { name, address } = req.body;

	if (!name || !address) {
		return res.status(400).json({ error: "Missing required fields" })
	}

	const pubkey = parsePubkey(address);
	if (!pubkey) {
		return res.status(400).json({ error: "Invalid address" })
	}

	if (addresses.has(address)) {
		return res.status(409).json({ error: "Address already exists" })
	}

	const contact: Contact = {
		id: contactId++,
		name,
		address,
		type: PublicKey.isOnCurve(pubkey.toBytes()) ? "wallet" : "pda",
		createdAt: new Date().toISOString(),
	}

	contacts.set(contact.id, contact);
	addresses.add(address);

	return res.status(201).json(contact);
}

export const getContacts = (req: Request, res: Response) => {
	const { type } = req.query;

	let list: Array<Contact> = [...contacts.values()];
	if (type === "wallet" || type === "pda") {
		list = list.filter(f => f.type == type);
	}

	list.sort((a, b) => a.id - b.id);
	return res.status(200).json(list)
}

export const getContactById = (req: Request, res: Response) => {
	const id = parseInt(req.params.id as string, 10);

	const contact = contacts.get(id);
	if (!contact) {
		return res.status(404).json({ error: "Contact not found" });
	}

	return res.status(200).json(contact);
};

export const updateContact = (req: Request, res: Response) => {
	const id = parseInt(req.params.id as string, 10);
	const { name } = req.body;

	if (!name) {
		return res.status(400).json({ error: "Missing name" });
	}
	const contact = contacts.get(id);
	if (!contact) {
		return res.status(404).json({ error: "Contact not found" });
	}

	contact.name = name;
	return res.status(200).json(contact)
};

export const deleteContact = (req: Request, res: Response) => {
	const id = parseInt(req.params.id as string, 10);

	const contact = contacts.get(id);
	if (!contact) {
		return res.status(404).json({ error: "Contact not found" });
	}

	addresses.delete(contact.address);
	contacts.delete(id);

	return res.status(200).json({ message: "Contact deleted" });
};

export const deriveAta = (req: Request, res: Response) => {
	const id = parseInt(req.params.id as string, 10);
	const { mintAddress } = req.body;

	if (!mintAddress) {
		return res.status(400).json({ error: "Missing mint address" });
	}
	const mintPubkey = parsePubkey(mintAddress);
	if (!mintPubkey) {
		return res.status(400).json({ error: "Invalid mint address" });
	}

	const contact = contacts.get(id);
	if (!contact) {
		return res.status(404).json({ error: "Contact not found" });
	}
	const ownerPubkey = new PublicKey(contact.address);

	const [pda] = PublicKey.findProgramAddressSync([ownerPubkey.toBuffer(), new PublicKey(TOKEN_PROGRAM_ID).toBuffer(), mintPubkey.toBuffer()], new PublicKey(ASSOCIATED_TOKEN_PROGRAM_ID))

	return res.status(200).json({ ata: pda.toBase58(), owner: contact.address, mint: mintAddress });
};

export const verifyOwnership = (req: Request, res: Response) => {
	const { address, message, signature } = req.body;
	if (!address || !message || !signature) {
		return res.status(400).json({ error: "Missing required fields" });
	}

	const addressPubkey = parsePubkey(address);
	if (!addressPubkey) {
		return res.status(400).json({ error: "Invalid address" });
	}

	try {
		const sigBytes = bs58.decode(signature);
		const addrBytes = bs58.decode(address);
		const valid = nacl.sign.detached.verify(Buffer.from(message), sigBytes, addrBytes);
		return res.status(200).json({ valid });
	} catch (error) {
		return res.status(400).json({ error: "Invalid input" })

	}
};

export const derivePda = (req: Request, res: Response) => {
	const { programId, seeds } = req.body;

	if (!programId || !seeds) {
		return res.status(400).json({ error: "Missing required fields" });
	}
	if (!Array.isArray(seeds)) {
		return res.status(400).json({ error: "Invalid seeds" });
	}
	const programPubkey = parsePubkey(programId);
	if (!programPubkey) {
		return res.status(400).json({ error: "Invalid ProgramId" });
	}

	const seedBytes: Buffer[] = [];
	for (const seed of seeds) {
		const bytes = Buffer.from(seed, "utf-8");
		if (bytes.length > 32) {
			return res.status(400).json({ error: "Seed exceeds 32 bytes" });
		}
		seedBytes.push(bytes);
	}
	const [pda, bump] = PublicKey.findProgramAddressSync(seedBytes, programPubkey);

	return res.status(200).json({ pda: pda.toBase58(), bump })
};
