// Unit and route tests mock Prisma and never connect; this only lets the client instantiate.
process.env.DATABASE_URL ??= "postgresql://unit:unit@127.0.0.1:5432/unit_test_only";
