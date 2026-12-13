import os

# El cliente de Anthropic se crea al importar; con una clave falsa no hace llamadas (los tests reemplazan `estructurado`).
os.environ.setdefault("ANTHROPIC_API_KEY", "sk-ant-test")
