import { createApplication, duplicateApplication } from "../../domain/entities.js";
import { validateApplication } from "../../domain/validators.js";
import { StorageError } from "../storage/adapter.js";
import { emit } from "../../app/events.js";

const KEY = "applications";

async function readAll(adapter) {
  const raw = await adapter.get(KEY);
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    throw new StorageError("Applications data is corrupted.", "corrupt");
  }
  return raw;
}

async function writeAll(adapter, list) {
  await adapter.set(KEY, list);
}

/**
 * @param {import('../storage/localStorageAdapter.js').createLocalStorageAdapter extends Function ? any : never} adapter
 */
function queueFollowUpSync(adapter) {
  Promise.resolve()
    .then(async () => {
      const { syncFollowUpEvents } = await import("../sync/followUpSync.js");
      await syncFollowUpEvents(adapter);
    })
    .catch(() => {
      /* sync best-effort */
    });
}

export function createApplicationsRepo(adapter) {
  return {
    async list() {
      return readAll(adapter);
    },

    async getById(id) {
      const list = await readAll(adapter);
      return list.find((item) => item.id === id) || null;
    },

    async create(input) {
      const entity = createApplication(input);
      const result = validateApplication(entity);
      if (!result.ok) {
        const error = new Error("Validation failed");
        error.name = "ValidationError";
        error.errors = result.errors;
        throw error;
      }

      const list = await readAll(adapter);
      list.push(entity);
      try {
        await writeAll(adapter, list);
      } catch (err) {
        if (err instanceof StorageError) throw err;
        throw err;
      }
      emit("app:data-changed", { entity: "applications", action: "create", id: entity.id });
      queueFollowUpSync(adapter);
      return entity;
    },

    async update(id, patch) {
      const list = await readAll(adapter);
      const index = list.findIndex((item) => item.id === id);
      if (index < 0) {
        const error = new Error("Application not found");
        error.name = "NotFoundError";
        throw error;
      }

      const entity = createApplication(patch, { existing: list[index] });
      entity.id = id;
      entity.createdAt = list[index].createdAt;

      const result = validateApplication(entity);
      if (!result.ok) {
        const error = new Error("Validation failed");
        error.name = "ValidationError";
        error.errors = result.errors;
        throw error;
      }

      list[index] = entity;
      await writeAll(adapter, list);
      emit("app:data-changed", { entity: "applications", action: "update", id });
      queueFollowUpSync(adapter);
      return entity;
    },

    async remove(id, { eventsRepo } = {}) {
      const list = await readAll(adapter);
      const next = list.filter((item) => item.id !== id);
      if (next.length === list.length) {
        const error = new Error("Application not found");
        error.name = "NotFoundError";
        throw error;
      }
      if (eventsRepo) {
        await eventsRepo.removeByApplicationId(id);
      } else {
        try {
          const { createEventsRepo } = await import("./eventsRepo.js");
          await createEventsRepo(adapter).removeByApplicationId(id);
        } catch {
          /* events module optional during early boot */
        }
      }
      await writeAll(adapter, next);
      emit("app:data-changed", { entity: "applications", action: "remove", id });
    },

    async duplicate(id) {
      const source = await this.getById(id);
      if (!source) {
        const error = new Error("Application not found");
        error.name = "NotFoundError";
        throw error;
      }
      const copy = duplicateApplication(source);
      const result = validateApplication(copy);
      if (!result.ok) {
        const error = new Error("Validation failed");
        error.name = "ValidationError";
        error.errors = result.errors;
        throw error;
      }
      const list = await readAll(adapter);
      list.push(copy);
      await writeAll(adapter, list);
      emit("app:data-changed", { entity: "applications", action: "create", id: copy.id });
      return copy;
    },

    async ensureInitialized() {
      const raw = await adapter.get(KEY);
      if (raw == null) {
        await writeAll(adapter, []);
        return { created: true };
      }
      if (!Array.isArray(raw)) {
        throw new StorageError("Applications data is corrupted.", "corrupt");
      }
      return { created: false };
    },
  };
}
