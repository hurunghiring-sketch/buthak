import { api } from "./api.mjs";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/pendakian/")) return env.ASSETS.fetch(request);
    const statement = (sql, args) => args.length ? env.DB.prepare(sql).bind(...args) : env.DB.prepare(sql);
    const db = env.DB && {
      get: (sql,...args) => statement(sql,args).first(),
      all: async (sql,...args) => (await statement(sql,args).all()).results,
      run: async (sql,...args) => (await statement(sql,args).run()).meta.changes
    };
    return api(request, db, env.RUANG_ADMIN_KEY);
  }
};
