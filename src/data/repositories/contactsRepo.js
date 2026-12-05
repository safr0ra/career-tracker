import {
  createContact,
  createCommunicationEntry,
  contactDisplayName,
} from "../../domain/entities.js";
import { validateContact, validateCommunicationEntry } from "../../domain/validators.js";
import { StorageError } from "../storage/adapter.js";
import { emit } from "../../app/events.js";

const KEY = "contacts";

async function readAll(adapter) {
  const raw = await adapter.get(KEY);
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new StorageError("Contacts data is corrupted.", "corrupt");
  return raw;
}

async function writeAll(adapter, list) {
  await adapter.set(KEY, list);
}

function validationError(errors) {
  const error = new Error("Validation failed");
  error.name = "ValidationError";
  error.errors = errors;
  throw error;
}

export function createContactsRepo(adapter) {
  return {
    async list() {
      return readAll(adapter);
    },

    async getById(id) {
      return (await readAll(adapter)).find((item) => item.id === id) || null;
    },

    async listByCompany(companyId) {
      return (await readAll(adapter)).filter((item) => item.companyId === companyId);
    },

    async create(input) {
      const entity = createContact(input);
      const result = validateContact(entity);
      if (!result.ok) validationError(result.errors);
      const list = await readAll(adapter);
      list.push(entity);
      await writeAll(adapter, list);
      emit("app:data-changed", { entity: "contacts", action: "create", id: entity.id });
      return entity;
    },

    async update(id, patch) {
      const list = await readAll(adapter);
      const index = list.findIndex((item) => item.id === id);
      if (index < 0) {
        const error = new Error("Contact not found");
        error.name = "NotFoundError";
        throw error;
      }
      const entity = createContact(patch, { existing: list[index] });
      entity.id = id;
      entity.createdAt = list[index].createdAt;
      const result = validateContact(entity);
      if (!result.ok) validationError(result.errors);
      list[index] = entity;
      await writeAll(adapter, list);
      emit("app:data-changed", { entity: "contacts", action: "update", id });
      return entity;
    },

    async addHistory(id, entryInput) {
      const entry = createCommunicationEntry(entryInput);
      const result = validateCommunicationEntry(entry);
      if (!result.ok) validationError(result.errors);
      const contact = await this.getById(id);
      if (!contact) {
        const error = new Error("Contact not found");
        error.name = "NotFoundError";
        throw error;
      }
      const history = [entry, ...(contact.communicationHistory || [])];
      return this.update(id, {
        ...contact,
        communicationHistory: history,
        lastContactAt: entry.date,
      });
    },

    /**
     * Remove contact and scrub application.contactIds. Never deletes applications.
     */
    async remove(id, { applicationsRepo }) {
      const list = await readAll(adapter);
      if (!list.some((item) => item.id === id)) {
        const error = new Error("Contact not found");
        error.name = "NotFoundError";
        throw error;
      }

      const apps = await applicationsRepo.list();
      for (const app of apps) {
        if ((app.contactIds || []).includes(id)) {
          const contactIds = app.contactIds.filter((cid) => cid !== id);
          const contact = list.find((c) => c.id === id);
          await applicationsRepo.update(app.id, {
            ...app,
            contactIds,
            contactNameSnapshot:
              app.contactNameSnapshot || (contact ? contactDisplayName(contact) : ""),
            contactEmail: app.contactEmail || contact?.email || "",
          });
        }
      }

      await writeAll(
        adapter,
        list.filter((item) => item.id !== id),
      );
      emit("app:data-changed", { entity: "contacts", action: "remove", id });
    },
  };
}
