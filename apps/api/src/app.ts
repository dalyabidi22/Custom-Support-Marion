import Fastify from "fastify";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import {
    serializerCompiler,
    validatorCompiler,
    jsonSchemaTransform,
    type ZodTypeProvider,
} from "fastify-type-provider-zod";

export function buildApp() {
    const app = Fastify().withTypeProvider<ZodTypeProvider>();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);

    app.register(swagger, {
        openapi: {
            info: { title: "Custom-Support-Marion API", version: "1.0.0" },
        },
        transform: jsonSchemaTransform,
    });
    app.register(swaggerUi, { routePrefix: "/docs" });

    return app;
}