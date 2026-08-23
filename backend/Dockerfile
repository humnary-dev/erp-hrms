# syntax=docker/dockerfile:1
FROM golang:1.26-alpine AS build
WORKDIR /src
RUN apk add --no-cache git
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/hrms-backend .

FROM gcr.io/distroless/static-debian12:nonroot AS final
WORKDIR /app
COPY --from=build /out/hrms-backend ./hrms-backend
COPY --from=build /src/manifest ./manifest
USER nonroot:nonroot
EXPOSE 8000
ENTRYPOINT ["./hrms-backend"]
