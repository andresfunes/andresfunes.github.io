.DEFAULT_GOAL := help
.PHONY: dev help

PORT ?= 8766

dev:
	@echo "English: http://127.0.0.1:$(PORT)/"
	@echo "Español: http://127.0.0.1:$(PORT)/es/"
	python3 -m http.server $(PORT) --bind 127.0.0.1

help:
	@echo "make dev — Iniciar el portfolio local (http://127.0.0.1:$(PORT)/)"
	@echo "make dev PORT=9000 — Usar otro puerto"
