"""Start the private service from a local configuration file; secrets stay out of argv."""
import argparse
import json
import os
from pathlib import Path

def main():
    parser = argparse.ArgumentParser(); parser.add_argument('--config', required=True)
    args = parser.parse_args(); config = json.loads(Path(args.config).read_text(encoding='utf-8-sig'))
    required = ['CITATION_MODEL_BUNDLE', 'CITATION_MODEL_CACHE', 'CITATION_AI_STATE_DIR', 'CITATION_AI_TOKEN']
    for key in required:
        if not isinstance(config.get(key), str) or not config[key]: raise ValueError('Incomplete local AI configuration')
        os.environ[key] = config[key]
    os.environ['HF_HOME'] = config['CITATION_MODEL_CACHE']
    os.environ['HF_HUB_CACHE'] = config['CITATION_MODEL_CACHE']
    os.environ['HF_HUB_DISABLE_XET'] = '1'
    os.environ['HF_HUB_DISABLE_SYMLINKS_WARNING'] = '1'
    os.environ['CITATION_AI_HOST'] = '127.0.0.1'
    os.environ['CITATION_AI_PORT'] = str(config.get('port', 8083))
    temp = Path(config['CITATION_AI_STATE_DIR']) / 'tmp'; temp.mkdir(parents=True, exist_ok=True)
    os.environ['TEMP'] = os.environ['TMP'] = str(temp)
    import tempfile
    tempfile.tempdir = str(temp)
    from service import main as serve
    serve()

if __name__ == '__main__': main()
