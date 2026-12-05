import { createCompany } from "../../domain/entities.js";
import { validateCompany } from "../../domain/validators.js";
import { normalizeCompanyName } from "../../domain/enums.js";
import { StorageError } from "../storage/adapter.js";
import { emit } from "../../app/events.js";

const KEY = "companies";

async function readAll(adapter) {
  const raw = await adapter.get(KEY);
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new StorageError("Companies data is corrupted.", "corrupt");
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

export function createCompaniesRepo(adapter) {
  return {
    async list() {
      return readAll(adapter);
    },

    async getById(id) {
      return (await readAll(adapter)).find((item) => item.id === id) || null;
    },

    async findByName(name, { excludeId } = {}) {
      const needle = normalizeCompanyName(name);
      if (!needle) return null;
      return (
        (await readAll(adapter)).find(
          (item) => item.id !== excludeId && normalizeCompanyName(item.name) === needle,
        ) || null
      );
    },

    async create(input, { allowDuplicate = false } = {}) {
      const entity = createCompany(input);
      const result = validateCompany(entity);
      if (!result.ok) validationError(result.errors);

      if (!allowDuplicate) {
        const dup = await this.findByName(entity.name);
        if (dup) {
          const error = new Error("A company with this name already exists.");
          error.name = "DuplicateError";
          error.duplicateId = dup.id;
          throw error;
        }
      }

      const list = await readAll(adapter);
      list.push(entity);
      await writeAll(adapter, list);
      emit("app:data-changed", { entity: "companies", action: "create", id: entity.id });
      return entity;
    },

    async update(id, patch, { allowDuplicate = false } = {}) {
      const list = await readAll(adapter);
      const index = list.findIndex((item) => item.id === id);
      if (index < 0) {
        const error = new Error("Company not found");
        error.name = "NotFoundError";
        throw error;
      }
      const entity = createCompany(patch, { existing: list[index] });
      entity.id = id;
      entity.createdAt = list[index].createdAt;
      const result = validateCompany(entity);
      if (!result.ok) validationError(result.errors);

      if (!allowDuplicate) {
        const dup = await this.findByName(entity.name, { excludeId: id });
        if (dup) {
          const error = new Error("A company with this name already exists.");
          error.name = "DuplicateError";
          error.duplicateId = dup.id;
          throw error;
        }
      }

      list[index] = entity;
      await writeAll(adapter, list);
      emit("app:data-changed", { entity: "companies", action: "update", id });
      return entity;
    },

    /**
     * Unlink related applications/contacts; never deletes applications.
     */
    async remove(id, { applicationsRepo, contactsRepo }) {
      const list = await readAll(adapter);
      if (!list.some((item) => item.id === id)) {
        const error = new Error("Company not found");
        error.name = "NotFoundError";
        throw error;
      }

      const apps = await applicationsRepo.list();
      for (const app of apps) {
        if (app.companyId === id) {
          await applicationsRepo.update(app.id, {
            ...app,
            companyId: null,
            companyNameSnapshot: app.companyNameSnapshot || list.find((c) => c.id === id)?.name || "",
          });
        }
      }

      const contacts = await contactsRepo.list();
      for (const contact of contacts) {
        if (contact.companyId === id) {
          await contactsRepo.update(contact.id, { ...contact, companyId: null });
        }
      }

      try {
        const { createEventsRepo } = await import("./eventsRepo.js");
        await createEventsRepo(adapter).unlinkCompany(id);
      } catch {
        /* optional */
      }

      await writeAll(
        adapter,
        list.filter((item) => item.id !== id),
      );
      emit("app:data-changed", { entity: "companies", action: "remove", id });
    },
  };
}
