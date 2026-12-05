import { createCalendarEvent } from "../../domain/entities.js";
import { validateCalendarEvent } from "../../domain/validators.js";
import { StorageError } from "../storage/adapter.js";
import { emit } from "../../app/events.js";

const KEY = "events";

async function readAll(adapter) {
  const raw = await adapter.get(KEY);
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new StorageError("Events data is corrupted.", "corrupt");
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

export function createEventsRepo(adapter) {
  return {
    async list() {
      return readAll(adapter);
    },

    async getById(id) {
      return (await readAll(adapter)).find((item) => item.id === id) || null;
    },

    async findOpenBySourceKey(sourceKey) {
      if (!sourceKey) return null;
      return (
        (await readAll(adapter)).find(
          (item) => item.sourceKey === sourceKey && !item.completed,
        ) || null
      );
    },

    async create(input) {
      const entity = createCalendarEvent(input);
      const result = validateCalendarEvent(entity);
      if (!result.ok) validationError(result.errors);
      const list = await readAll(adapter);
      list.push(entity);
      await writeAll(adapter, list);
      emit("app:data-changed", { entity: "events", action: "create", id: entity.id });
      return entity;
    },

    async update(id, patch) {
      const list = await readAll(adapter);
      const index = list.findIndex((item) => item.id === id);
      if (index < 0) {
        const error = new Error("Event not found");
        error.name = "NotFoundError";
        throw error;
      }
      const entity = createCalendarEvent(patch, { existing: list[index] });
      entity.id = id;
      entity.createdAt = list[index].createdAt;
      const result = validateCalendarEvent(entity);
      if (!result.ok) validationError(result.errors);
      list[index] = entity;
      await writeAll(adapter, list);
      emit("app:data-changed", { entity: "events", action: "update", id });
      return entity;
    },

    async complete(id, completed = true) {
      const current = await this.getById(id);
      if (!current) {
        const error = new Error("Event not found");
        error.name = "NotFoundError";
        throw error;
      }
      return this.update(id, {
        ...current,
        completed,
        completedAt: completed ? new Date().toISOString() : null,
      });
    },

    async remove(id) {
      const list = await readAll(adapter);
      const next = list.filter((item) => item.id !== id);
      if (next.length === list.length) {
        const error = new Error("Event not found");
        error.name = "NotFoundError";
        throw error;
      }
      await writeAll(adapter, next);
      emit("app:data-changed", { entity: "events", action: "remove", id });
    },

    async removeByApplicationId(applicationId) {
      const list = await readAll(adapter);
      const next = list.filter((item) => item.applicationId !== applicationId);
      if (next.length !== list.length) {
        await writeAll(adapter, next);
        emit("app:data-changed", { entity: "events", action: "bulk-remove", applicationId });
      }
    },

    async unlinkContact(contactId) {
      const list = await readAll(adapter);
      let dirty = false;
      const next = list.map((item) => {
        if (item.contactId !== contactId) return item;
        dirty = true;
        return createCalendarEvent({ ...item, contactId: null }, { existing: item });
      });
      if (dirty) {
        await writeAll(adapter, next);
        emit("app:data-changed", { entity: "events", action: "unlink-contact", contactId });
      }
    },

    async unlinkCompany(companyId) {
      const list = await readAll(adapter);
      let dirty = false;
      const next = list.map((item) => {
        if (item.companyId !== companyId) return item;
        dirty = true;
        return createCalendarEvent({ ...item, companyId: null }, { existing: item });
      });
      if (dirty) {
        await writeAll(adapter, next);
        emit("app:data-changed", { entity: "events", action: "unlink-company", companyId });
      }
    },
  };
}
