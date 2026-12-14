# -*- coding: utf-8 -*-
"""Pruebas del puente Capri ⇄ Hermes (2.36). No necesitan Hermes instalado: revisan la casa que Capri le arma
(alma, permisos por nivel, reglas que ni el modo yolo salta, el mundo por SSH) y la API del cerebro.
python prueba_hermes.py"""
import json
import os
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hermes_puente as hp  # noqa: E402
import capri_cerebro as cc  # noqa: E402


def leer(p, nombre):
    with open(os.path.join(p.home, nombre), encoding='utf-8') as f:
        return f.read()


class Puente(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.p = hp.Puente(self.dir, log=lambda *a: None)

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def test_casa_propia_y_llave_api(self):
        self.assertTrue(self.p.home.startswith(self.dir))
        self.assertGreater(len(self.p.cfg['key_api']), 20)
        otra = hp.Puente(self.dir, log=lambda *a: None)
        self.assertEqual(otra.cfg['key_api'], self.p.cfg['key_api'])   # se conserva entre reinicios

    def test_niveles(self):
        for nivel, modo in (('correa', 'manual'), ('equilibrada', 'smart'), ('libre', 'smart')):
            self.p.poner({'nivel': nivel})
            self.assertEqual(self.p.preparar('Kiga', {'gemini': 'AIza-x'}), '')
            y = leer(self.p, 'config.yaml')
            self.assertIn('  mode: ' + modo, y)
            self.assertIn('backend: local', y)
            self.assertEqual('smart_policy' in y, nivel != 'correa')
            for regla in ('*capri-cerebro*datos*', '*AppData*Roaming*Capri*', '*diskpart*'):
                self.assertIn(json.dumps(regla), y)
            self.assertIn('Kiga', leer(self.p, 'SOUL.md'))
        self.assertIn('ESCALATE', hp.POLITICA['libre'])
        self.assertIn('borrar', hp.POLITICA['libre'])

    def test_llaves_y_faltantes(self):
        self.assertIn('falta la key', self.p.preparar('Kiga', {}))
        self.p.poner({'cerebro': 'claude'})
        self.assertEqual(self.p.preparar('Kiga', {'claude': 'sk-ant-x'}), '')
        env = leer(self.p, '.env')
        self.assertIn('ANTHROPIC_API_KEY=sk-ant-x', env)
        self.assertIn('API_SERVER_KEY=' + self.p.cfg['key_api'], env)
        self.p.poner({'cerebro': 'ollama'})
        self.assertIn('modelo', self.p.preparar('Kiga', {}))
        self.assertEqual(self.p.preparar('Kiga', {}, 'qwen2.5:3b'), '')
        y = leer(self.p, 'config.yaml')
        self.assertIn('provider: "custom"', y)
        self.assertIn('11434', y)

    def test_mundo_por_ssh(self):
        m = hp.Puente(self.dir, log=lambda *a: None, mundo=True)
        self.assertNotEqual(m.home, self.p.home)
        self.assertEqual(m.cfg['puerto'], hp.PUERTO + 1)
        self.assertIn('IP', m.preparar('Kiga', {'gemini': 'k'}, base=self.p.cfg))
        m.poner({'ssh_host': '192.168.1.50', 'ssh_user': 'capri', 'ssh_puerto': 2222})
        self.assertEqual(m.preparar('Kiga', {'gemini': 'k'}, base=self.p.cfg), '')
        y, env = leer(m, 'config.yaml'), leer(m, '.env')
        self.assertIn('backend: ssh', y)
        self.assertIn('mode: "off"', y)
        self.assertNotIn('deny:', y)
        self.assertIn('TERMINAL_SSH_HOST=192.168.1.50', env)
        self.assertIn('TERMINAL_SSH_PORT=2222', env)
        # nada de opciones ni espacios colados en el host o el usuario
        m.poner({'ssh_host': '-oProxyCommand=calc', 'ssh_user': 'a b'})
        self.assertEqual(m.cfg['ssh_host'], '192.168.1.50')
        self.assertEqual(m.cfg['ssh_user'], 'capri')

    def test_gemini_plugin_o_puerta_openai(self):
        # sin el plugin «google» (Hermes 1.0+): la puerta compatible con OpenAI, con el modelo del chat de Capri
        self.assertEqual(self.p.preparar('Kiga', {'gemini': 'AIza-x'}, modelo_app='gemini-3.6-flash'), '')
        y = leer(self.p, 'config.yaml')
        self.assertIn('provider: "custom"', y)
        self.assertIn(hp.GEMINI_OPENAI, y)
        self.assertIn('default: "gemini-3.6-flash"', y)
        self.assertIn('api_key: "AIza-x"', y)
        # con el plugin instalado: el proveedor nativo «gemini» y la key en .env
        os.makedirs(os.path.join(self.p.home, 'plugins', 'google'))
        open(os.path.join(self.p.home, 'plugins', 'google', 'plugin.yaml'), 'w').close()
        self.p.preparar('Kiga', {'gemini': 'AIza-x'}, modelo_app='gemini-3.6-flash')
        y = leer(self.p, 'config.yaml')
        self.assertIn('provider: "gemini"', y)
        self.assertNotIn('api_key', y)
        self.assertIn('GEMINI_API_KEY=AIza-x', leer(self.p, '.env'))
        self.assertEqual(self.p.info()['gemini_via'], 'plugin')

    def test_respeta_lo_que_escribe_hermes(self):
        self.p.preparar('Kiga', {'gemini': 'k'})
        with open(os.path.join(self.p.home, 'config.yaml'), 'a', encoding='utf-8') as f:
            f.write('_config_version: 59\nplugins:\n  enabled:\n    - google\n_default_plugins_installed:\n  - google\n')
        self.p.poner({'nivel': 'libre'})
        self.p.preparar('Kiga', {'gemini': 'k'})
        y = leer(self.p, 'config.yaml')
        self.assertIn('_config_version: 59', y)
        self.assertIn('    - google', y)
        self.assertEqual(y.count('approvals:'), 1)
        self.assertEqual(y.count('model:'), 1)

    def test_poner_dice_si_reiniciar(self):
        self.assertTrue(self.p.poner({'nivel': 'libre'}))
        self.assertFalse(self.p.poner({'nivel': 'libre'}))
        self.assertFalse(self.p.poner({'on': True}))
        self.assertFalse(self.p.poner({'nivel': 'sin-limites'}))   # no existe: se queda igual
        self.assertEqual(self.p.cfg['nivel'], 'libre')

    def test_eventos(self):
        self.p._evento('r1', json.dumps({'event': 'tool.started', 'tool': 'terminal', 'preview': 'echo hola'}))
        self.p._evento('r1', json.dumps({'event': 'message.delta', 'delta': 'x'}))
        self.p._evento('r1', json.dumps({'event': 'approval.request', 'command': 'rm -rf x', 'prompt_id': 'p1',
                                         'execution_generation': 2, 'choices': ['once', 'deny']}))
        self.p._evento('r1', json.dumps({'event': 'run.completed', 'output': 'listo'}))
        ev = self.p.runs['r1']['eventos']
        self.assertEqual([e['tipo'] for e in ev], ['tool.started', 'approval.request', 'run.completed'])
        self.assertEqual(ev[1]['prompt_id'], 'p1')
        self.assertTrue(self.p.runs['r1']['fin'])


class Api(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.cb = cc.Cerebro(cc.Memoria(self.dir, cifrar=False), 0)

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def test_info_y_cfg(self):
        i = self.cb.hermes_info()
        self.assertTrue(i['ok'])
        self.assertIn('pc', i)
        self.assertIn('mundo', i)
        code, r = cc.api_hermes(self.cb, 'cfg', {'nivel': 'correa'})
        self.assertEqual(code, 200)
        self.assertEqual(r['pc']['nivel'], 'correa')
        code, r = cc.api_hermes(self.cb, 'cfg', {'cual': 'mundo', 'ssh_host': '10.0.0.5', 'ssh_user': 'capri'})
        self.assertEqual(r['mundo']['ssh_host'], '10.0.0.5')

    def test_id_invalido(self):
        self.assertEqual(cc.api_hermes(self.cb, 'run', {'id': '../../x'})[0], 400)
        self.assertEqual(cc.api_hermes(self.cb, 'nada', {'id': 'run_1'})[0], 404)

    def test_llaves_del_sync(self):
        self.cb.sincronizar({'dispositivo': 'app', 'cfg': {'key': 'AIza', 'claude_key': 'sk-ant', 'groq_key': 'gsk'}})
        ll = self.cb.hermes_llaves()
        self.assertEqual((ll['gemini'], ll['claude'], ll['groq']), ('AIza', 'sk-ant', 'gsk'))


if __name__ == '__main__':
    unittest.main(verbosity=1)
