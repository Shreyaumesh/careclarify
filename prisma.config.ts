import { definePrismaConfig } from "prisma/config";
import { defineConfig as sqliteConfig } from "@prisma/orm-sqlite/config";

export default definePrismaConfig({
  orm: sqliteConfig({
    contract: "prisma/schema.prisma",
    db: {
      connection: "file:./dev.db",
    },
  }),
});
