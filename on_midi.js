/*!
 * on_midiplay V1.5.0 by Ohiro
 *
 * Copyright (c) 2026 Ohiro
 *
 * Licensed under the MIT License.
 *
 * This software incorporates code from JZZ.js and WebAudio-TinySynth.
 * The code derived from them has been modified by Ohiro,
 * including changes for legacy-browser compatibility
 * and integration into on_midiplay.
 * The WebAudio-TinySynth-derived code remains under the Apache License 2.0.
 *
 * JZZ.js:
 * Copyright (c) 2015-26 Jazz-Soft
 *
 * MIT License
 *
 * Copyright (c) 2026 Ohiro
 * Copyright (c) 2015-26 Jazz-Soft
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * WebAudio-TinySynth:
 * Copyright (c) g200kg
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
(function() {
	var _scope = typeof window === 'undefined' ? global : window;
	var Promise = _scope.Promise;
	if (typeof Promise !== 'function') {
		Promise = function(executor) {
			var self = this;
			this._state = 0;
			this._value = undefined;
			this._deferreds = [];
			var resolve = function(newValue) {
				if (self._state !== 0) return;
				if (newValue && (typeof newValue === 'object' || typeof newValue ===
						'function') && typeof newValue.then === 'function') {
					newValue.then(resolve, reject);
					return
				}
				self._state = 1;
				self._value = newValue;
				self._handle()
			};
			var reject = function(reason) {
				if (self._state !== 0) return;
				self._state = 2;
				self._value = reason;
				self._handle()
			};
			try {
				executor(resolve, reject)
			} catch (e) {
				reject(e)
			}
		};
		Promise.prototype._handle = function() {
			var self = this;
			if (this._state === 0) return;
			setTimeout(function() {
				while (self._deferreds.length > 0) {
					var deferred = self._deferreds.shift();
					var cb = self._state === 1 ? deferred.onFulfilled : deferred.onRejected;
					if (cb === null) {
						(self._state === 1 ? deferred.resolve : deferred.reject)(self._value);
						continue
					}
					try {
						var res = cb(self._value);
						deferred.resolve(res)
					} catch (e) {
						deferred.reject(e)
					}
				}
			}, 0)
		};
		Promise.prototype.then = function(onFulfilled, onRejected) {
			var self = this;
			return new Promise(function(resolve, reject) {
				self._deferreds.push({
					onFulfilled: typeof onFulfilled === 'function' ? onFulfilled : null,
					onRejected: typeof onRejected === 'function' ? onRejected : null,
					resolve: resolve,
					reject: reject
				});
				self._handle()
			})
		};
		Promise.prototype['catch'] = function(onRejected) {
			return this.then(null, onRejected)
		};
		Promise.resolve = function(val) {
			return new Promise(function(resolve) {
				resolve(val)
			})
		};
		Promise.reject = function(err) {
			return new Promise(function(resolve, reject) {
				reject(err)
			})
		}
	}
	window.AudioContext = window.AudioContext || window.webkitAudioContext;
	if (window.AudioContext) {
		if (!AudioContext.prototype.resume) {
			AudioContext.prototype.resume = function() {
				var self = this;
				return new Promise(function(resolve) {
					resolve()
				})
			}
		}
		var unlockEvents = ['touchstart', 'click', 'keydown'];
		var unlock = function() {
			var context = (window.JZZ && JZZ.lib && JZZ.lib.getAudioContext) ? JZZ.lib
				.getAudioContext() : null;
			if (context && context.state === 'suspended') {
				context.resume().then(function() {
					removeEventListeners()
				})
			} else if (context && context.state === 'running') {
				removeEventListeners()
			}
		};
		var removeEventListeners = function() {
			for (var i = 0; i < unlockEvents.length; i++) {
				document.removeEventListener(unlockEvents[i], unlock)
			}
		};
		for (var i = 0; i < unlockEvents.length; i++) {
			document.addEventListener(unlockEvents[i], unlock, !1)
		}
	}
})();
(function() {
	var _addEvent = function(type, fn) {
		this.attachEvent('on' + type, fn)
	};
	var _removeEvent = function(type, fn) {
		this.detachEvent('on' + type, fn)
	};
	if (typeof window !== 'undefined' && !window.addEventListener) {
		window.addEventListener = _addEvent;
		window.removeEventListener = _removeEvent
	}
	if (typeof document !== 'undefined' && !document.addEventListener) {
		document.addEventListener = _addEvent;
		document.removeEventListener = _removeEvent;
		var _origCreateElement = document.createElement;
		document.createElement = function(tagName) {
			var el = _origCreateElement(tagName);
			if (el && !el.addEventListener) {
				el.addEventListener = _addEvent;
				el.removeEventListener = _removeEvent
			}
			return el
		}
	}
	if (typeof window !== 'undefined' && typeof window.CustomEvent !== 'function') {
		function CustomEvent(type, params) {
			params = params || {
				bubbles: !1,
				cancelable: !1,
				detail: undefined
			};
			var evt;
			try {
				evt = document.createEvent('CustomEvent');
				evt.initCustomEvent(type, !!params.bubbles, !!params.cancelable, params.detail)
			} catch (e) {
				evt = document.createEventObject();
				evt.type = type;
				evt.detail = params.detail
			}
			return evt
		}
		CustomEvent.prototype = window.Event ? window.Event.prototype : {};
		window.CustomEvent = CustomEvent
	}
	if (typeof window !== 'undefined' && typeof window.Event !== 'function') {
		function _IEEvent(type) {
			var evt;
			try {
				evt = document.createEvent('Event');
				evt.initEvent(type, !1, !1)
			} catch (e) {
				evt = document.createEventObject();
				evt.type = type
			}
			return evt
		}
		window.Event = _IEEvent
	}
	if (!Array.prototype.includes) {
		Array.prototype.includes = function(val) {
			for (var i = 0; i < this.length; i++)
				if (this[i] === val) return !0;
			return !1
		}
	}
	if (!Object.keys) {
		Object.keys = function(obj) {
			var keys = [];
			for (var k in obj)
				if (Object.prototype.hasOwnProperty.call(obj, k)) keys.push(k);
			return keys
		}
	}
	if (typeof console === 'undefined') {
		window.console = {
			log: function() {},
			warn: function() {},
			error: function() {}
		}
	}
})();
(function() {
	var VERSION = '1.5.0';
	var _cfg = {
		replace: 'auto',
		placement: 'replace',
		output: 'webmidi',
		sysex: !0
	};
	var _choices = {
		replace: ['auto', 'optin', 'fallback', 'off'],
		placement: ['replace', 'after'],
		output: ['webmidi', 'tiny']
	};
	var _players = [];
	var _dataUri_re = /^data:/i;
	var _audioMidi_re = /^data:audio\/midi/i;
	var _midiExt_re = /\.(midi?|kar|rmi|midi2)$/i;
	var _audioExt_re = /\.(mp3|wav|ogg)$/i;
	var _midiMimeShu = ['audio/midi', 'audio/mid', 'audio/x-midi', 'audio/x-mid',
		'midi/mid', 'application/x-midi', 'audio/midi2'
	];
	var _midiMimeRe = new RegExp(_midiMimeShu.join('|'));
	var _mpegMime = 'audio/mpeg';
	var _oggMime = 'audio/ogg';
	var _wavMime = 'audio/wav';
	var attr = function(el, name) {
		return el && el.attributes && el.attributes[name] ? el.attributes[name].nodeValue :
			''
	};
	var attrInt = function(el, name) {
		var n = attr(el, name);
		return n == parseInt(n, 10) ? n : 0
	};
	var isTruthy = function(v) {
		return !!(v && v.toLowerCase() != 'f' && v != 'false' && v != 0)
	};
	var attrBool = function(el, name) {
		return isTruthy(attr(el, name))
	};
	var attrFlag = function(el, name) {
		var a = el && el.attributes && el.attributes[name];
		return !!a && a.specified !== !1 && (a.nodeValue === '' || isTruthy(a.nodeValue))
	};
	var isMidi = function(src, mime) {
		return src.match(_audioMidi_re) || src.match(_midiExt_re) || (mime &&
			_midiMimeShu.indexOf(mime) + 1)
	};
	var isAudio = function(src, mime) {
		return src.match(_audioExt_re) || mime == _mpegMime || mime == _wavMime ||
			mime == _oggMime
	};
	var _idx = function(arr, v) {
		for (var i = 0; i < arr.length; i++)
			if (arr[i] === v) return i;
		return -1
	};
	var _setOption = function(k, v) {
		if (_choices[k]) {
			v = String(v).toLowerCase();
			if (_idx(_choices[k], v) < 0) return
		} else if (k == 'sysex') {
			v = isTruthy(String(v))
		} else return;
		_cfg[k] = v
	};
	var _optValue = function(el) {
		var a = el && el.attributes && el.attributes['data-on-midi'];
		return (a && a.specified !== !1) ? String(a.nodeValue) : null
	};
	var _loopValue = function(v) {
		if (v == parseInt(v, 10) && v > 0) return parseInt(v, 10);
		return isTruthy(v) ? -1 : 0
	};
	var attrFlagDef = function(el, name, def) {
		var a = el && el.attributes && el.attributes[name];
		return (a && a.specified !== !1) ? attrFlag(el, name) : def
	};
	var _list = function(root, name) {
		var ret = [],
			coll, i;
		if (root.nodeName == name) ret.push(root);
		coll = root.getElementsByTagName(name);
		for (i = 0; i < coll.length; i++) ret.push(coll[i]);
		return ret
	};
	var _withMarker = function(root) {
		var ret = [],
			coll, i;
		if (_optValue(root) !== null) ret.push(root);
		coll = root.querySelectorAll ? root.querySelectorAll('[data-on-midi]') :
			root.getElementsByTagName('*');
		for (i = 0; i < coll.length; i++)
			if (_optValue(coll[i]) !== null && _idx(ret, coll[i]) < 0) ret.push(coll[i]);
		return ret
	};
	var _wanted = function(el) {
		var v;
		if (el._onmidi) return !1;
		v = _optValue(el);
		if (v !== null && v.toLowerCase() == 'off') return !1;
		if (_cfg.replace == 'optin') return v !== null;
		return !0
	};
	var _webAudio = function() {
		var C = window.AudioContext || window.webkitAudioContext,
			p;
		if (!C) return !1;
		p = C.prototype;
		return !!((p.createGain || p.createGainNode) && p.createDynamicsCompressor &&
			p.createBuffer && p.createOscillator && p.createPeriodicWave && p.createBufferSource
		)
	};
	var _mimeOf = function(v) {
		return String(v || '').split(';')[0].replace(/^\s+|\s+$/g, '').toLowerCase()
	};
	var _isMidi2 = function(src, mime) {
		return /\.midi2$/i.test(src) || /^data:audio\/midi2[;,]/i.test(src) ||
			_mimeOf(mime) == 'audio/midi2'
	};
	var _audioProbe;
	var _canPlayAudio = function(mime) {
		try {
			if (!_audioProbe) _audioProbe = document.createElement('audio');
			return !!String(_audioProbe.canPlayType(mime)).replace(/^no$/, '')
		} catch (e) {
			return !1
		}
	};
	var _hasPlugin = function(mime) {
		try {
			var m = navigator.mimeTypes && navigator.mimeTypes[mime];
			return !!(m && m.enabledPlugin)
		} catch (e) {
			return !1
		}
	};
	var _nativeMidi = function(tag, src, type) {
		var t = _mimeOf(type),
			list, i, test;
		if (_isMidi2(src, type)) return !1;
		list = _idx(_midiMimeShu, t) < 0 ? _midiMimeShu : [t];
		test = tag == 'AUDIO' ? _canPlayAudio : _hasPlugin;
		for (i = 0; i < list.length; i++)
			if (test(list[i])) return !0;
		return !1
	};
	var _replaceable = function(tag, src, type) {
		return _cfg.replace != 'fallback' || (_webAudio() && !_nativeMidi(tag, src,
			type))
	};
	var _isMidiObject = function(el) {
		var src = attr(el, 'data');
		return el.nodeName == 'OBJECT' && !!src && !!isMidi(src, attr(el, 'type'))
	};
	var _insideMidiObject = function(el) {
		var p = el.parentNode,
			v;
		while (p && p.nodeName) {
			if (_isMidiObject(p)) {
				v = _optValue(p);
				if (p._onmidi || _wanted(p) || (v !== null && v.toLowerCase() == 'off'))
					return !0
			}
			p = p.parentNode
		}
		return !1
	};
	var _innerEmbeds = function(el) {
		return el.getElementsByTagName ? _list(el, 'EMBED') : []
	};
	var _objectReplaceable = function(el) {
		var i, c, src, list;
		if (!_replaceable('OBJECT', attr(el, 'data'), attr(el, 'type'))) return !1;
		if (_cfg.replace != 'fallback') return !0;
		list = _innerEmbeds(el);
		for (i = 0; i < list.length; i++) {
			c = list[i];
			src = attr(c, 'src');
			if (src && isMidi(src, attr(c, 'type')) && _nativeMidi('EMBED', src, attr(
					c, 'type'))) return !1
		}
		return !0
	};
	var _audioExt = {
		mp3: 'audio/mpeg',
		ogg: 'audio/ogg',
		oga: 'audio/ogg',
		opus: 'audio/ogg; codecs=opus',
		wav: 'audio/wav',
		m4a: 'audio/mp4',
		mp4: 'audio/mp4',
		aac: 'audio/aac',
		flac: 'audio/flac',
		webm: 'audio/webm'
	};
	var _otherPlayable = function(sources) {
		var i, src, type, m;
		if (_cfg.replace != 'fallback') return !1;
		for (i = 0; i < sources.length; i++) {
			src = sources[i][0];
			type = sources[i][1];
			if (!src || isMidi(src, type)) continue;
			if (!type) {
				m = /^data:([^;,]+)/i.exec(src);
				if (m) type = m[1];
				else {
					m = /\.([a-z0-9]+)(\?[^#]*)?(#.*)?$/i.exec(src);
					type = m && _audioExt[m[1].toLowerCase()]
				}
			}
			if (type && _canPlayAudio(type)) return !0
		}
		return !1
	};
	var _collect = function(root) {
		var list, el, i, j, src, mime, items = [],
			sources, item, ch, pname, v, tag, type, inner, k;
		list = _list(root, 'AUDIO');
		for (i = 0; i < list.length; i++) {
			el = list[i];
			if (!_wanted(el)) continue;
			src = attr(el, 'src');
			sources = src ? [
				[src]
			] : [];
			if (el.children) {
				for (j = 0; j < el.children.length; j++) {
					if (el.children[j].nodeName == 'SOURCE' && el.children[j].attributes)
						sources.push([attr(el.children[j], 'src'), attr(el.children[j], 'type')]);
				}
			}
			src = undefined;
			type = undefined;
			for (j = 0; j < sources.length; j++) {
				if (isMidi(sources[j][0], sources[j][1])) {
					src = sources[j][0];
					type = sources[j][1];
					break
				}
				if (isAudio(sources[j][0], sources[j][1])) break
			}
			if (src && _replaceable('AUDIO', src, type) && !_otherPlayable(sources))
				items.push({
					dom: el,
					type: 'audio',
					src: src,
					loop: attrFlag(el, 'loop') ? -1 : 0,
					auto: attrFlag(el, 'autoplay'),
					ctrl: attrFlag(el, 'controls')
				})
		}
		list = _list(root, 'EMBED');
		for (i = 0; i < list.length; i++) {
			el = list[i];
			if (!_wanted(el)) continue;
			src = attr(el, 'src');
			mime = src ? attr(el, 'type') : undefined;
			if (isMidi(src, mime) && !_insideMidiObject(el) && _replaceable('EMBED',
					src, mime)) items.push({
				dom: el,
				type: 'embed',
				src: src,
				loop: (el.attributes.loop && el.attributes.loop.specified !== !1) ? (el
					.attributes.loop.nodeValue === '' ? -1 : _loopValue(el.attributes.loop
						.nodeValue)) : 0,
				auto: attrFlag(el, 'autostart') || attrFlag(el, 'autoplay'),
				ctrl: !0
			})
		}
		list = _list(root, 'OBJECT');
		for (i = 0; i < list.length; i++) {
			el = list[i];
			if (!_wanted(el)) continue;
			src = attr(el, 'data');
			mime = src ? attr(el, 'type') : undefined;
			if (isMidi(src, mime) && !_insideMidiObject(el) && _objectReplaceable(el)) {
				item = {
					dom: el,
					type: 'object',
					src: src,
					loop: 0,
					auto: !1,
					ctrl: !0
				};
				items.push(item);
				inner = _innerEmbeds(el);
				for (k = 0; k < inner.length; k++) {
					ch = inner[k];
					if (!isMidi(attr(ch, 'src'), attr(ch, 'type'))) continue;
					if (!item.auto) item.auto = attrFlag(ch, 'autostart') || attrFlag(ch,
						'autoplay');
					if (!item.loop && ch.attributes.loop && ch.attributes.loop.specified !==
						!1) item.loop = ch.attributes.loop.nodeValue === '' ? -1 : _loopValue(
						ch.attributes.loop.nodeValue)
				}
				if (el.children) {
					for (j = 0; j < el.children.length; j++) {
						ch = el.children[j];
						if (ch.nodeName == 'PARAM' && ch.attributes) {
							pname = attr(ch, 'name');
							if (pname == 'loop') item.loop = _loopValue(attr(ch, 'value'));
							else if (pname == 'autoplay' || pname == 'autostart') item.auto =
								attrBool(ch, 'value');
						}
					}
				}
			}
		}
		list = _withMarker(root);
		for (i = 0; i < list.length; i++) {
			el = list[i];
			tag = el.nodeName;
			if (tag == 'AUDIO' || tag == 'EMBED' || tag == 'OBJECT' || el._onmidi)
				continue;
			v = _optValue(el);
			if (!v || v.toLowerCase() == 'off') continue;
			items.push({
				dom: el,
				type: 'div',
				src: v,
				loop: attrFlag(el, 'data-on-midi-loop') ? -1 : 0,
				auto: attrFlag(el, 'data-on-midi-autoplay'),
				ctrl: attrFlagDef(el, 'data-on-midi-controls', !0),
				width: attr(el, 'data-on-midi-width')
			})
		}
		return items
	};
	var checkMime = function(url, onOk, onFail, onErr) {
		if (url.match(_dataUri_re)) {
			url.match(_audioMidi_re) ? onOk() : onFail()
		} else {
			var xhr = new XMLHttpRequest(),
				done = !1;
			xhr.onreadystatechange = function() {
				if (this.readyState == this.HEADERS_RECEIVED || (this.readyState == this
						.DONE && !done)) {
					done = !0;
					if (this.status == 200) {
						var ct = this.getResponseHeader('Content-Type');
						var cd = this.getResponseHeader('Content-Disposition');
						if (cd && cd[cd.length - 1] == '"') cd = cd.slice(0, -1);
						(ct && _midiMimeRe.test(ct)) || (ct == 'application/octet-stream' &&
							url.match(_midiExt_re)) || (cd && cd.match(_midiExt_re)) || url.match(
							/^file:/i) ? onOk() : onFail()
					} else onErr();
					xhr.abort()
				}
			};
			xhr.open('HEAD', url, !0);
			xhr.send()
		}
	};
	var decodeDataUri = function(str) {
		var start = str.indexOf(',') + 1,
			i, code, buf = [];
		if (str.substring(0, start).match(/;base64/i)) return JZZ.lib.fromBase64(
			str.substring(start));
		for (i = start; i < str.length; i++) {
			if (str[i] == '%') {
				code = parseInt(str.substr(i + 1, 2), 16);
				if (!isNaN(code)) {
					buf.push(String.fromCharCode(code));
					i += 2
				} else buf.push('%')
			} else buf.push(str[i])
		}
		return buf.join('')
	};
	var parseMidi = function(data) {
		try {
			return JZZ.MIDI.SMF(data)
		} catch (e) {
			try {
				return new JZZ.MIDI.Clip(data)
			} catch (e) {}
		}
	};
	var _gesturePending = [],
		_gestureHooked = !1;
	var _gestureEvents = ['mousedown', 'keydown', 'touchend'];
	var _onGesture = function(fn) {
		var i;
		if (!_gestureHooked) {
			_gestureHooked = !0;
			var fire = function(e) {
				var list = _gesturePending,
					k;
				_gesturePending = [];
				_gestureHooked = !1;
				for (k = 0; k < _gestureEvents.length; k++) document.removeEventListener(
					_gestureEvents[k], fire, !0);
				for (k = 0; k < list.length; k++) list[k](e);
			};
			for (i = 0; i < _gestureEvents.length; i++) document.addEventListener(
				_gestureEvents[i], fire, !0);
		}
		_gesturePending.push(fn)
	};
	var _activated = !1;
	(function() {
		var mark = function() {
			_activated = !0;
			for (var k = 0; k < _gestureEvents.length; k++) document.removeEventListener(
				_gestureEvents[k], mark, !0);
		};
		for (var k = 0; k < _gestureEvents.length; k++) document.addEventListener(
			_gestureEvents[k], mark, !0);
	})();
	var _hasActivation = function() {
		return _activated || !!(navigator.userActivation && navigator.userActivation
			.hasBeenActive)
	};
	var _startOnGesture = function(player) {
		if (_hasActivation()) {
			player.play();
			return
		}
		_onGesture(function(e) {
			var t = e && (e.target || e.srcElement),
				inside = !1;
			try {
				inside = !!(t && player.gui && player.gui.contains && player.gui.contains(
					t))
			} catch (x) {}
			if (!inside) player.play();
		})
	};
	var loadSource = function(player, url, autoplay, loop) {
		var isData = url.match(_dataUri_re);
		var onLoad = function(data) {
			var midi = parseMidi(data);
			if (midi) {
				player.load(midi);
				if (loop) player.loop(loop);
				if (autoplay) _startOnGesture(player);
			} else {
				player.error('MIDIファイルとして読み込めませんでした')
			}
		};
		if (isData) {
			onLoad(decodeDataUri(url))
		} else {
			player.message('読み込み中…');
			var xhr = new XMLHttpRequest();
			xhr.onreadystatechange = function() {
				if (this.readyState == this.DONE) {
					if (this.status == 200) {
						var raw = xhr.response,
							data = '',
							c, chunk;
						if (typeof ArrayBuffer !== 'undefined' && raw instanceof ArrayBuffer) {
							raw = new Uint8Array(raw);
							for (c = 0; c < raw.length; c += 8192) {
								chunk = Array.prototype.slice.call(raw, c, c + 8192);
								data += String.fromCharCode.apply(null, chunk)
							}
						} else {
							try {
								raw = xhr.responseText
							} catch (e) {
								if (typeof xhr.responseBody !== 'undefined') {
									var arr = new VBArray(xhr.responseBody).toArray();
									raw = "";
									for (var i = 0; i < arr.length; i++) {
										raw += String.fromCharCode(arr[i])
									}
								} else {
									raw = ""
								}
							}
							for (c = 0; c < raw.length; c++) {
								data += String.fromCharCode(raw.charCodeAt(c) & 0xff)
							}
						}
						onLoad(data)
					} else {
						player.error(this.status ? 'MIDIを読み込めませんでした (HTTP ' + this.status +
							')' : 'MIDIを読み込めませんでした (通信エラー)')
					}
				}
			};
			try {
				xhr.responseType = 'arraybuffer'
			} catch (e) {}
			try {
				xhr.overrideMimeType('text/plain; charset=x-user-defined')
			} catch (e) {}
			xhr.open('GET', url, !0);
			xhr.send()
		}
	};
	var buildPlayer = function(host, o) {
		var holder = host,
			player, origDestroy;
		if (o.controls === !1) {
			holder = document.createElement('div');
			holder.style.display = 'none';
			host.appendChild(holder)
		}
		player = new JZZ.gui.Player({
			at: holder,
			link: !0,
			midi: _cfg.output != 'tiny',
			width: o.width
		});
		_players.push(player);
		player.host = host;
		origDestroy = player.destroy;
		player.destroy = function() {
			var i = _idx(_players, player);
			if (i >= 0) _players.splice(i, 1);
			try {
				origDestroy.call(player)
			} catch (e) {}
			if (holder !== host && holder.parentNode) holder.parentNode.removeChild(
				holder);
			if (o.onDestroy) o.onDestroy();
		};
		player.loadUrl = function(url, opt) {
			opt = opt || {};
			loadSource(player, url, opt.autoplay, opt.loop === !0 ? -1 : (opt.loop ||
				0))
		};
		if (o.src) loadSource(player, o.src, o.autoplay, o.loop);
		return player
	};
	var _process = function(item) {
		var el = item.dom,
			parent = el.parentNode,
			host, next, after, oldDisplay;
		var o = {
			src: item.src,
			loop: item.loop,
			autoplay: item.auto,
			controls: item.ctrl,
			width: item.width
		};
		el._onmidi = !0;
		if (item.type == 'div') return buildPlayer(el, o);
		if (!parent) return null;
		host = document.createElement('div');
		host.style.cssText =
			'display:inline-block;margin:0;padding:0;border:none;cursor:default';
		after = _cfg.placement == 'after';
		next = el.nextSibling;
		oldDisplay = el.style ? el.style.display : '';
		parent.insertBefore(host, after ? next : el);
		if (after) {
			if (el.style) el.style.display = 'none'
		} else parent.removeChild(el);
		o.onDestroy = function() {
			if (host.parentNode) host.parentNode.removeChild(host);
			if (after) {
				if (el.style) el.style.display = oldDisplay
			} else parent.insertBefore(el, next && next.parentNode === parent ? next :
				null)
		};
		return buildPlayer(host, o)
	};
	var scan = function(root) {
		var items, i, ret = [],
			p;
		root = root || document;
		items = _collect(root);
		if (items.length) init();
		for (i = 0; i < items.length; i++) {
			p = _process(items[i]);
			if (p) ret.push(p);
		}
		return ret
	};
	var create = function(target, opts) {
		var host = target;
		if (typeof target == 'string') {
			host = document.getElementById(target.charAt(0) == '#' ? target.substring(
				1) : target);
			if (!host && document.querySelector) {
				try {
					host = document.querySelector(target)
				} catch (e) {}
			}
		}
		if (!host || !host.appendChild) return null;
		opts = opts || {};
		init();
		host._onmidi = !0;
		return buildPlayer(host, {
			src: opts.src,
			autoplay: opts.autoplay,
			controls: opts.controls,
			width: opts.width,
			loop: opts.loop === !0 ? -1 : (opts.loop || 0)
		})
	};
	var stopAll = function() {
		for (var i = 0; i < _players.length; i++) {
			try {
				_players[i].stop()
			} catch (e) {}
		}
	};
	var _applyOutput = function() {
		var P = window.JZZ && JZZ.gui && JZZ.gui.Player;
		if (P) P.jzzOptions = _cfg.output == 'tiny' ? {
			engine: 'none'
		} : {
			sysex: _cfg.sysex
		}
	};
	var init = function() {
		if (!window.JZZ) window.JZZ = _jzz_engine_sakusei();
		if (!JZZ.synth || !JZZ.synth.Tiny) _tiny_synth_sakusei();
		JZZ.synth.Tiny.register('WebAudio-TinySynth');
		if (!JZZ.MIDI.SMF) _smf_parser_sakusei();
		if (!JZZ.gui || !JZZ.gui.Player) _player_gui_sakusei();
		_applyOutput();
		init = function() {}
	};
	var _observer = null,
		_timer = null,
		_pending = null;
	var _auto = function() {
		if (_cfg.replace != 'off') scan();
	};
	var _schedule = function() {
		if (_pending) return;
		_pending = setTimeout(function() {
			_pending = null;
			_auto()
		}, 30)
	};
	var _stopWatch = function() {
		if (_observer) {
			_observer.disconnect();
			_observer = null
		}
		if (_timer) {
			clearInterval(_timer);
			_timer = null
		}
		if (_pending) {
			clearTimeout(_pending);
			_pending = null
		}
	};
	var _startWatch = function() {
		if (_cfg.replace == 'off') {
			_stopWatch();
			return
		}
		if (_observer || _timer) return;
		if (typeof MutationObserver !== 'undefined' && document.documentElement) {
			_observer = new MutationObserver(_schedule);
			_observer.observe(document.documentElement, {
				childList: !0,
				subtree: !0,
				attributes: !0,
				attributeFilter: ['src', 'data', 'type', 'data-on-midi']
			})
		} else {
			_timer = setInterval(_auto, 500)
		}
		_auto()
	};
	var config = function(opts) {
		var k, ret = {};
		if (opts)
			for (k in opts)
				if (opts.hasOwnProperty(k)) _setOption(k, opts[k]);
		_applyOutput();
		_startWatch();
		for (k in _cfg)
			if (_cfg.hasOwnProperty(k)) ret[k] = _cfg[k];
		return ret
	};
	window.OnMidi = {
		version: VERSION,
		config: config,
		scan: scan,
		create: create,
		players: _players,
		stopAll: stopAll
	};
	(function() {
		var s = document.currentScript,
			k, c = window.OnMidiConfig;
		if (s) {
			for (k in _cfg)
				if (_cfg.hasOwnProperty(k) && attr(s, 'data-on-midi-' + k)) _setOption(k,
					attr(s, 'data-on-midi-' + k));
		}
		if (c)
			for (k in c)
				if (c.hasOwnProperty(k)) _setOption(k, c[k]);
		_startWatch();
	})();

	function _jzz_engine_sakusei() {
		var _version = '1.9.3';
		var i, j, k, m, n;
		var _time = Date.now || function() {
			return new Date().getTime()
		};
		var _startTime = _time();
		var _now = typeof performance != 'undefined' && performance.now ? function() {
			return performance.now()
		} : function() {
			return _time() - _startTime
		};
		var _schedule = function(f) {
			setTimeout(f, 0)
		};

		function _nop() {}

		function _func(f) {
			return typeof f == 'function'
		}

		function _R() {
			this._orig = this;
			this._ready = !1;
			this._queue = [];
			this._log = []
		}
		_R.prototype._exec = function() {
			while (this._ready && this._queue.length) {
				var x = this._queue.shift();
				x[0].apply(this, x[1])
			}
		};
		_R.prototype._push = function(func, arg) {
			this._queue.push([func, arg]);
			_R.prototype._exec.apply(this)
		};
		_R.prototype._slip = function(func, arg) {
			this._queue.unshift([func, arg])
		};
		_R.prototype._pause = function() {
			this._ready = !1
		};
		_R.prototype._resume = function() {
			this._ready = !0;
			_R.prototype._exec.apply(this)
		};
		_R.prototype._break = function(err) {
			this._orig._bad = !0;
			this._orig._log.push(err || 'Unknown JZZ error')
		};
		_R.prototype._repair = function() {
			this._orig._bad = !1
		};
		_R.prototype._crash = function(err) {
			this._break(err);
			this._resume()
		};
		_R.prototype._err = function() {
			return this._log[this._log.length - 1]
		};
		_R.prototype.log = function() {
			return _clone(this._log)
		};
		_R.prototype._dup = function() {
			var F = function() {};
			F.prototype = this._orig;
			var ret = new F();
			ret._ready = !1;
			ret._queue = [];
			return ret
		};
		_R.prototype._image = function() {
			return this._dup()
		};
		_R.prototype._thenable = function() {
			if (this.then) return this;
			var self = this;
			var F = function() {};
			F.prototype = self;
			var ret = new F();
			ret.then = function(good, bad) {
				self._push(_then, [good, bad]);
				return this
			};
			return ret
		};

		function _then(good, bad) {
			if (this._bad) {
				if (_func(bad)) bad.apply(this, [new Error(this._err())]);
			} else {
				if (_func(good)) good.apply(this, [this]);
			}
		}

		function _wait(obj, delay) {
			if (this._bad) obj._crash(this._err());
			else setTimeout(function() {
				obj._resume()
			}, delay)
		}
		_R.prototype.wait = function(delay) {
			if (!delay) return this;
			var ret = this._image();
			this._push(_wait, [ret, delay]);
			return ret._thenable()
		};

		function _kick(obj) {
			if (this._bad) obj._break(this._err());
			obj._resume()
		}

		function _rechain(self, obj, name) {
			self[name] = function() {
				var arg = arguments;
				var ret = obj._image();
				this._push(_kick, [ret]);
				return ret[name].apply(ret, arg)
			}
		}

		function _and(q) {
			if (!this._bad) {
				if (_func(q)) q.apply(this);
				else console.log(q)
			}
		}
		_R.prototype.and = function(func) {
			this._push(_and, [func]);
			return this._thenable()
		};

		function _or(q) {
			if (this._bad) {
				if (_func(q)) q.apply(this);
				else console.log(q)
			}
		}
		_R.prototype.or = function(func) {
			this._push(_or, [func]);
			return this._thenable()
		};
		_R.prototype._info = {};
		_R.prototype.info = function() {
			var info = _clone(this._orig._info);
			if (typeof info.engine == 'undefined') info.engine = 'none';
			if (typeof info.sysex == 'undefined') info.sysex = !0;
			return info
		};
		_R.prototype.name = function() {
			return this.info().name
		};

		function _close(obj) {
			if (this._bad) obj._crash(this._err());
			else {
				this._break('Closed');
				obj._resume()
			}
		}
		_R.prototype.close = function() {
			var ret = new _R();
			if (this._close) this._push(this._close, []);
			this._push(_close, [ret]);
			return ret._thenable()
		};

		function _tryAny(arr) {
			if (!arr.length) {
				this._break();
				return
			}
			var func = arr.shift();
			if (arr.length) {
				var self = this;
				this._slip(_or, [function() {
					_tryAny.apply(self, [arr])
				}])
			}
			try {
				this._repair();
				func.apply(this)
			} catch (err) {
				this._break(err.toString())
			}
		}

		function _push(arr, obj) {
			for (var i = 0; i < arr.length; i++)
				if (arr[i] === obj) return;
			arr.push(obj)
		}

		function _pop(arr, obj) {
			for (var i = 0; i < arr.length; i++)
				if (arr[i] === obj) {
					arr.splice(i, 1);
					return
				}
		}

		function _J() {
			_R.apply(this)
		}
		_J.prototype = new _R();

		function _for(x, f) {
			for (var k in x)
				if (x.hasOwnProperty(k)) f.call(this, k);
		}

		function _clone(obj, key, val) {
			if (typeof key == 'undefined') return _clone(obj, [], []);
			if (obj instanceof Object) {
				for (var i = 0; i < key.length; i++)
					if (key[i] === obj) return val[i];
				var ret;
				if (obj instanceof Array) ret = [];
				else ret = {};
				key.push(obj);
				val.push(ret);
				_for(obj, function(k) {
					ret[k] = _clone(obj[k], key, val)
				});
				return ret
			}
			return obj
		}
		_J.prototype._info = {
			name: 'JZZ.js',
			ver: _version,
			version: _version,
			inputs: [],
			outputs: []
		};
		var _outs = [];
		var _ins = [];
		var _outsW = [];
		var _insW = [];
		var _outsM = {};
		var _insM = {};

		function _postRefresh() {
			_jzz._info.engine = _engine._type;
			_jzz._info.version = _engine._version;
			_jzz._info.sysex = _engine._sysex;
			_jzz._info.inputs = [];
			_jzz._info.outputs = [];
			_outs = [];
			_ins = [];
			_engine._allOuts = {};
			_engine._allIns = {};
			var i, x;
			for (i = 0; i < _engine._outs.length; i++) {
				x = _engine._outs[i];
				if (_outsM[x.name]) continue;
				x.engine = _engine;
				_engine._allOuts[x.name] = x;
				_jzz._info.outputs.push({
					id: x.name,
					name: x.name,
					manufacturer: x.manufacturer,
					version: x.version,
					engine: _engine._type
				});
				_outs.push(x)
			}
			for (i = 0; i < _virtual._outs.length; i++) {
				x = _virtual._outs[i];
				if (_outsM[x.name]) continue;
				_jzz._info.outputs.push({
					id: x.name,
					name: x.name,
					manufacturer: x.manufacturer,
					version: x.version,
					engine: x.type
				});
				_outs.push(x)
			}
			for (i = 0; i < _engine._ins.length; i++) {
				x = _engine._ins[i];
				if (_insM[x.name]) continue;
				x.engine = _engine;
				_engine._allIns[x.name] = x;
				_jzz._info.inputs.push({
					id: x.name,
					name: x.name,
					manufacturer: x.manufacturer,
					version: x.version,
					engine: _engine._type
				});
				_ins.push(x)
			}
			for (i = 0; i < _virtual._ins.length; i++) {
				x = _virtual._ins[i];
				if (_insM[x.name]) continue;
				_jzz._info.inputs.push({
					id: x.name,
					name: x.name,
					manufacturer: x.manufacturer,
					version: x.version,
					engine: x.type
				});
				_ins.push(x)
			}
			if (_jzz._watcher && _jzz._watcher._handles.length) {
				var diff = _diff(_insW, _outsW, _jzz._info.inputs, _jzz._info.outputs);
				if (diff) {
					for (j = 0; j < diff.inputs.removed.length; j++) {
						x = _engine._inMap[diff.inputs.removed[j].name];
						if (x) x._closeAll();
					}
					for (j = 0; j < diff.outputs.removed.length; j++) {
						x = _engine._outMap[diff.outputs.removed[j].name];
						if (x) x._closeAll();
					}
					_schedule(function() {
						_fireW(diff)
					})
				}
			}
			_insW = _jzz._info.inputs;
			_outsW = _jzz._info.outputs
		}

		function _refresh() {
			if (!this._bad) _engine._refresh(this);
		}
		_J.prototype.refresh = function() {
			this._push(_refresh, []);
			return this._thenable()
		};

		function _filterList(q, arr) {
			var i, n;
			if (_func(q)) q = q(arr);
			if (!(q instanceof Array)) q = [q];
			var before = [];
			var after = [];
			var etc = arr.slice();
			var a = before;
			for (i = 0; i < q.length; i++) {
				if (typeof q[i] == 'undefined') a = after;
				else if (q[i] instanceof RegExp)
					for (n = 0; n < etc.length; n++) {
						if (q[i].test(etc[n].name)) {
							a.push(etc[n]);
							etc.splice(n, 1);
							n--
						}
					} else {
						for (n = 0; n < etc.length; n++)
							if (q[i] + '' === n + '' || q[i] === etc[n].name || (q[i] instanceof Object &&
									q[i].name === etc[n].name)) {
								a.push(etc[n]);
								etc.splice(n, 1);
								n--
							}
					}
			}
			return a == before ? before : before.concat(etc).concat(after)
		}

		function _notFound(port, q) {
			var msg;
			if (q instanceof RegExp) msg = 'Port matching ' + q + ' not found';
			else if (q instanceof Object || typeof q == 'undefined') msg =
				'Port not found';
			else msg = 'Port "' + q + '" not found';
			port._crash(msg)
		}

		function _openMidiOut(port, arg) {
			if (this._bad) port._crash(this._err());
			else {
				var arr = _filterList(arg, _outs);
				if (!arr.length) {
					_notFound(port, arg);
					return
				}
				var pack = function(x) {
					return function() {
						x.engine._openOut(this, x.name)
					}
				};
				for (var i = 0; i < arr.length; i++) arr[i] = pack(arr[i]);
				port._slip(_tryAny, [arr]);
				port._resume()
			}
		}
		_J.prototype.openMidiOut = function(arg) {
			var port = new _M();
			this._push(_refresh, []);
			this._push(_openMidiOut, [port, arg]);
			return port._thenable()
		};
		_J.prototype._openMidiOutNR = function(arg) {
			var port = new _M();
			this._push(_openMidiOut, [port, arg]);
			return port._thenable()
		};

		function _openMidiIn(port, arg) {
			if (this._bad) port._crash(this._err());
			else {
				var arr = _filterList(arg, _ins);
				if (!arr.length) {
					_notFound(port, arg);
					return
				}
				var pack = function(x) {
					return function() {
						x.engine._openIn(this, x.name)
					}
				};
				for (var i = 0; i < arr.length; i++) arr[i] = pack(arr[i]);
				port._slip(_tryAny, [arr]);
				port._resume()
			}
		}
		_J.prototype.openMidiIn = function(arg) {
			var port = new _M();
			this._push(_refresh, []);
			this._push(_openMidiIn, [port, arg]);
			return port._thenable()
		};
		_J.prototype._openMidiInNR = function(arg) {
			var port = new _M();
			this._push(_openMidiIn, [port, arg]);
			return port._thenable()
		};

		function _onChange(watcher, arg) {
			if (this._bad) watcher._crash();
			else {
				watcher._slip(_connectW, [arg]);
				watcher._resume()
			}
		}
		_J.prototype.onChange = function(arg) {
			if (!this._orig._watcher) this._orig._watcher = new _W();
			var watcher = this._orig._watcher._image();
			this._push(_onChange, [watcher, arg]);
			return watcher._thenable()
		};
		_J.prototype._close = function() {
			_engine._close();
			var a = _plugged.slice();
			for (var i = 0; i < a.length; i++)
				if (a[i]) {
					if (a[i]._close) a[i]._close();
					else if (a[i].close) a[i].close();
				}
		};

		function _M() {
			_R.apply(this);
			this._handles = [];
			this._outs = []
		}
		_M.prototype = new _R();
		_M.prototype._filter = function(msg) {
			if (this._orig._mpe) {
				var out;
				var outs = 0;
				if (this._handles && this._handles.length) {
					outs = this._handles.length;
					out = this._handles[0]
				}
				if (this._outs && this._outs.length) {
					outs = this._outs.length;
					out = this._outs[0]
				}
				if (outs == 1 && !out._mpe) {
					msg = this._orig._mpe.filter(msg)
				}
			}
			return msg
		};
		_M.prototype._receive = function(msg) {
			this._emit(this._filter(msg))
		};

		function _receive(msg) {
			if (!this._bad) this._receive(msg);
		}
		_M.prototype.send = function() {
			this._push(_receive, [_midi.apply(null, arguments)]);
			return this._thenable()
		};
		_M.prototype.note = function(c, n, v, t) {
			this.noteOn(c, n, v);
			if (typeof this._ch == 'undefined' && typeof this._master == 'undefined') {
				if (t > 0) this.wait(t).noteOff(c, n);
			} else {
				if (v > 0) this.wait(v).noteOff(c);
			}
			return this._thenable()
		};

		function _midi(msg) {
			return msg.isMidi2 ? new UMP(msg) : MIDI.apply(null, arguments)
		}
		_M.prototype._emit = function(msg) {
			var i, m;
			for (i = 0; i < this._handles.length; i++) {
				m = _midi(msg);
				this._handles[i].apply(this, [m._stamp(this)])
			}
			for (i = 0; i < this._outs.length; i++) {
				m = _midi(msg);
				if (!m._stamped(this._outs[i])) this._outs[i].send(m._stamp(this));
			}
		};

		function _emit(msg) {
			this._emit(msg)
		}
		_M.prototype.emit = function(msg) {
			this._push(_emit, [msg]);
			return this._thenable()
		};

		function _connect(arg) {
			if (_func(arg)) _push(this._orig._handles, arg);
			else _push(this._orig._outs, arg)
		}

		function _disconnect(arg) {
			if (typeof arg == 'undefined') {
				this._orig._handles = [];
				this._orig._outs = []
			} else if (_func(arg)) _pop(this._orig._handles, arg);
			else _pop(this._orig._outs, arg)
		}
		_M.prototype.connect = function(arg) {
			this._push(_connect, [arg]);
			return this._thenable()
		};
		_M.prototype.disconnect = function(arg) {
			this._push(_disconnect, [arg]);
			return this._thenable()
		};
		_M.prototype.connected = function() {
			return this._orig._handles.length + this._orig._outs.length
		};
		_M.prototype._image = function() {
			var dup = this._dup();
			dup._gr = this._gr;
			dup._ch = this._ch;
			dup._sxid = this._sxid;
			dup._master = this._master;
			dup._band = this._band;
			return dup
		};
		_M.prototype._sxid = 0x7f;
		_M.prototype.sxId = function(id) {
			if (typeof id == 'undefined') id = _M.prototype._sxid;
			if (id == this._sxid) return this._thenable();
			id = _7b(id);
			var img = this._image();
			img._sxid = id;
			this._push(_kick, [img]);
			return img._thenable()
		};
		_M.prototype.ch = function(c) {
			if (c == this._ch || typeof c == 'undefined' && typeof this._ch ==
				'undefined') return this._thenable();
			var img = this._image();
			if (typeof c != 'undefined') c = _ch(c);
			img._ch = c;
			img._master = undefined;
			img._band = undefined;
			this._push(_kick, [img]);
			return img._thenable()
		};
		_M.prototype.MIDI1 = function() {
			var img = this._image();
			img._ch = undefined;
			img._sxid = _M.prototype._sxid;
			img._master = undefined;
			img._band = undefined;
			this._push(_kick, [img]);
			return img._thenable()
		};
		_M.prototype.MIDI2 = function() {
			var img = this._image();
			img._ch = undefined;
			img._sxid = _M.prototype._sxid;
			img._master = undefined;
			img._band = undefined;
			var m2 = new _M2(img);
			this._push(_kick, [m2]);
			return m2._thenable()
		};

		function _mpe(m, n) {
			if (!this._orig._mpe) this._orig._mpe = new MPE();
			this._orig._mpe.setup(m, n)
		}
		_M.prototype.mpe = function(m, n) {
			if (m == this._master && n == this._band || typeof m == 'undefined' &&
				typeof this._master == 'undefined') return this._thenable();
			if (typeof m != 'undefined') MPE.validate(m, n);
			if (!n) return this.ch(m);
			var img = this._image();
			img._ch = undefined;
			img._master = m;
			img._band = n;
			this._push(_mpe, [m, n]);
			this._push(_kick, [img]);
			return img._thenable()
		};

		function _validateChannel(c) {
			if (c != parseInt(c) || c < 0 || c > 15)
				throw RangeError(
					'Bad channel value (must not be less than 0 or more than 15): ' + c);
		}

		function _M2(sink) {
			_R.apply(this);
			this._sink = sink
		}
		_M2.prototype = new _R();
		_M2.prototype._sxid = _M.prototype._sxid;
		_M2.prototype._receive = function(msg) {
			this._sink._receive(msg)
		};

		function _midi2(msg) {
			return msg.isMidi && !msg.isMidi2 ? new MIDI(msg) : UMP.apply(null,
				arguments)
		}
		_M2.prototype.send = function() {
			this._push(_receive, [_midi2.apply(null, arguments)]);
			return this._thenable()
		};
		_M2.prototype._image = _M.prototype._image;
		_M2.prototype.connect = function(arg) {
			this._sink.connect(arg);
			this._push(_kick, [this._sink]);
			return this._thenable()
		};
		_M2.prototype.disconnect = function(arg) {
			this._sink.disconnect(arg);
			this._push(_kick, [this._sink]);
			return this._thenable()
		};
		_M2.prototype.connected = function() {
			return this._sink.connected()
		};
		_M2.prototype.sxId = _M.prototype.sxId;
		_M2.prototype.ch = _M.prototype.ch;
		_M2.prototype.gr = function(g) {
			if (g == this._gr || typeof g == 'undefined' && typeof this._gr ==
				'undefined') return this._thenable();
			var img = this._image();
			if (typeof g != 'undefined') g = _7b(g);
			img._gr = g;
			this._push(_kick, [img]);
			return img._thenable()
		};
		_M2.prototype.MIDI1 = function() {
			var img = this._sink._image();
			this._push(_kick, [img]);
			return img._thenable()
		};
		_M2.prototype.MIDI2 = function() {
			var img = this._image();
			img._gr = undefined;
			img._ch = undefined;
			img._sxid = _M.prototype._sxid;
			this._push(_kick, [img]);
			return img._thenable()
		};

		function _W() {
			_R.apply(this);
			this._handles = [];
			_rechain(this, _jzz, 'refresh');
			_rechain(this, _jzz, 'openMidiOut');
			_rechain(this, _jzz, 'openMidiIn');
			_rechain(this, _jzz, 'onChange');
			_rechain(this, _jzz, 'close')
		}
		_W.prototype = new _R();

		function _connectW(arg) {
			if (_func(arg)) {
				if (!this._orig._handles.length) _engine._watch();
				_push(this._orig._handles, arg)
			}
		}

		function _disconnectW(arg) {
			if (typeof arg == 'undefined') this._orig._handles = [];
			else _pop(this._orig._handles, arg);
			if (!this._orig._handles.length) _engine._unwatch();
		}
		_W.prototype.connect = function(arg) {
			this._push(_connectW, [arg]);
			return this._thenable()
		};
		_W.prototype.disconnect = function(arg) {
			this._push(_disconnectW, [arg]);
			return this._thenable()
		};

		function _changed(x0, y0, x1, y1) {
			var i;
			if (x0.length != x1.length || y0.length != y1.length) return !0;
			for (i = 0; i < x0.length; i++)
				if (x0[i].name != x1[i].name) return !0;
			for (i = 0; i < y0.length; i++)
				if (y0[i].name != y1[i].name) return !0;
			return !1
		}

		function _diff(x0, y0, x1, y1) {
			if (!_changed(x0, y0, x1, y1)) return;
			var ax = [];
			var ay = [];
			var rx = [];
			var ry = [];
			var i;
			var h = {};
			for (i = 0; i < x0.length; i++) h[x0[i].name] = !0;
			for (i = 0; i < x1.length; i++)
				if (!h[x1[i].name]) ax.push(x1[i]);
			h = {};
			for (i = 0; i < x1.length; i++) h[x1[i].name] = !0;
			for (i = 0; i < x0.length; i++)
				if (!h[x0[i].name]) rx.push(x0[i]);
			h = {};
			for (i = 0; i < y0.length; i++) h[y0[i].name] = !0;
			for (i = 0; i < y1.length; i++)
				if (!h[y1[i].name]) ay.push(y1[i]);
			h = {};
			for (i = 0; i < y1.length; i++) h[y1[i].name] = !0;
			for (i = 0; i < y0.length; i++)
				if (!h[y0[i].name]) ry.push(y0[i]);
			return {
				inputs: {
					added: ax,
					removed: rx
				},
				outputs: {
					added: ay,
					removed: ry
				}
			}
		}

		function _fireW(arg) {
			for (i = 0; i < _jzz._watcher._handles.length; i++) _jzz._watcher._handles[
				i].apply(_jzz, [arg]);
		}
		var _jzz;
		var _engine = {
			_outs: [],
			_ins: [],
			_close: _nop
		};
		var _virtual = {
			_outs: [],
			_ins: []
		};
		var _plugged = [];

		function _tryNODE() {
			if (typeof module != 'undefined' && module.exports) {
				var onmidi = require('on-midi');
				if (onmidi) {
					_initNode(onmidi);
					return
				}
			}
			this._break()
		}

		function _tryonPlugin() {
			var div = document.createElement('div');
			div.style.visibility = 'hidden';
			document.body.appendChild(div);
			var obj = document.createElement('object');
			obj.style.visibility = 'hidden';
			obj.style.width = '0px';
			obj.style.height = '0px';
			obj.classid = 'CLSID:1ACE1618-1C7D-4561-AEE1-34842AA85E90';
			obj.type = 'audio/x-on';
			document.body.appendChild(obj);
			if (obj.ison) {
				_initonPlugin(obj);
				return
			}
			this._break()
		}
		var _navigator;
		var _requestMIDIAccess;

		function _findMidiAccess() {
			if (typeof navigator !== 'undefined' && navigator.requestMIDIAccess) {
				_navigator = navigator;
				_requestMIDIAccess = navigator.requestMIDIAccess;
				try {
					if (_requestMIDIAccess.toString().indexOf('JZZ(') != -1)
						_requestMIDIAccess = undefined
				} catch (err) {}
			}
		}

		function _tryWebMIDI() {
			_findMidiAccess();
			if (_requestMIDIAccess) {
				var self = this;
				var onGood = function(midi) {
					_initWebMIDI(midi);
					self._resume()
				};
				var onBad = function(msg) {
					self._crash(msg)
				};
				var opt = {};
				_requestMIDIAccess.call(_navigator, opt).then(onGood, onBad);
				this._pause();
				return
			}
			this._break()
		}

		function _tryWebMIDIsysex() {
			_findMidiAccess();
			if (_requestMIDIAccess) {
				var self = this;
				var onGood = function(midi) {
					_initWebMIDI(midi, !0);
					self._resume()
				};
				var onBad = function(msg) {
					self._crash(msg)
				};
				var opt = {
					sysex: !0
				};
				_requestMIDIAccess.call(_navigator, opt).then(onGood, onBad);
				this._pause();
				return
			}
			this._break()
		}

		function _tryCRX() {
			var self = this;
			var inst;
			var msg;

			function eventHandle(evt) {
				inst = !0;
				var a = evt.detail;
				if (!a) {
					if (!msg) msg = document.getElementById('on-midi-msg');
					if (!msg) return;
					try {
						a = JSON.parse(msg.innerText)
					} catch (err) {}
					msg.innerText = ''
				}
				document.removeEventListener('on-midi-msg', eventHandle);
				if (a[0] === 'version') {
					_initCRX(msg, a[2]);
					self._resume()
				} else {
					self._crash()
				}
			}
			this._pause();
			try {
				document.addEventListener('on-midi-msg', eventHandle);
				document.dispatchEvent(new Event('on-midi'))
			} catch (err) {}
			setTimeout(function() {
				if (!inst) self._crash();
			}, 50)
		}

		function _zeroBreak() {
			this._pause();
			var self = this;
			_schedule(function() {
				self._crash()
			})
		}

		function _filterEngines(opt) {
			var ret = [];
			var arr = _filterEngineNames(opt);
			for (var i = 0; i < arr.length; i++) {
				if (arr[i] == 'webmidi') {
					if (opt && opt.sysex === !0) ret.push(_tryWebMIDIsysex);
					if (!opt || opt.sysex !== !0 || opt.degrade === !0) ret.push(_tryWebMIDI);
				} else if (arr[i] == 'node') {
					ret.push(_tryNODE);
					ret.push(_zeroBreak)
				} else if (arr[i] == 'extension') ret.push(_tryCRX);
				else if (arr[i] == 'plugin') ret.push(_tryonPlugin);
			}
			ret.push(_initNONE);
			return ret
		}

		function _filterEngineNames(opt) {
			var web = ['node', 'extension', 'plugin', 'webmidi'];
			if (!opt || !opt.engine) return web;
			var arr = opt.engine instanceof Array ? opt.engine : [opt.engine];
			var dup = {};
			var none;
			var etc;
			var head = [];
			var tail = [];
			var i;
			for (i = 0; i < arr.length; i++) {
				var name = arr[i].toString().toLowerCase();
				if (dup[name]) continue;
				dup[name] = !0;
				if (name === 'none') none = !0;
				if (name === 'etc' || typeof name == 'undefined') etc = !0;
				if (etc) tail.push(name);
				else head.push(name);
				_pop(web, name)
			}
			if (etc || head.length || tail.length) none = !1;
			return none ? [] : head.concat(etc ? web : tail)
		}

		function _initJZZ(opt) {
			_jzz = new _J();
			_jzz._options = opt;
			_jzz._push(_tryAny, [_filterEngines(opt)]);
			_jzz.refresh();
			_jzz._resume()
		}

		function _initNONE() {
			_engine._type = 'none';
			_engine._version = _version;
			_engine._sysex = !0;
			_engine._outs = [];
			_engine._ins = [];
			_engine._outMap = {};
			_engine._inMap = {};
			_engine._refresh = function() {
				_postRefresh()
			};
			_engine._watch = _nop;
			_engine._unwatch = _nop;
			_engine._close = _nop
		}

		function _initEngineJP() {
			_engine._inArr = [];
			_engine._outArr = [];
			_engine._inMap = {};
			_engine._outMap = {};
			_engine._outsW = [];
			_engine._insW = [];
			_engine._version = _engine._main.version;
			_engine._sysex = !0;
			var watcher;

			function _closeAll() {
				for (var i = 0; i < this.clients.length; i++) this._close(this.clients[i]);
			}
			_engine._refresh = function() {
				_engine._outs = [];
				_engine._ins = [];
				var i, x;
				for (i = 0;
					(x = _engine._main.MidiOutInfo(i)).length; i++) {
					_engine._outs.push({
						type: _engine._type,
						name: x[0],
						manufacturer: x[1],
						version: x[2]
					})
				}
				for (i = 0;
					(x = _engine._main.MidiInInfo(i)).length; i++) {
					_engine._ins.push({
						type: _engine._type,
						name: x[0],
						manufacturer: x[1],
						version: x[2]
					})
				}
				_postRefresh()
			};
			_engine._openOut = function(port, name) {
				var impl = _engine._outMap[name];
				if (!impl) {
					if (_engine._pool.length <= _engine._outArr.length) _engine._pool.push(
						_engine._newPlugin());
					impl = {
						name: name,
						clients: [],
						info: {
							name: name,
							manufacturer: _engine._allOuts[name].manufacturer,
							version: _engine._allOuts[name].version,
							type: 'MIDI-out',
							sysex: _engine._sysex,
							engine: _engine._type
						},
						_close: function(port) {
							_engine._closeOut(port)
						},
						_closeAll: _closeAll,
						_receive: function(a) {
							if (a.length) this.plugin.MidiOutRaw(a.slice());
						}
					};
					var plugin = _engine._pool[_engine._outArr.length];
					impl.plugin = plugin;
					_engine._outArr.push(impl);
					_engine._outMap[name] = impl
				}
				if (!impl.open) {
					var s = impl.plugin.MidiOutOpen(name);
					if (s !== name) {
						if (s) impl.plugin.MidiOutClose();
						port._break();
						return
					}
					impl.open = !0
				}
				port._orig._impl = impl;
				_push(impl.clients, port._orig);
				port._info = impl.info;
				port._receive = function(arg) {
					impl._receive(arg)
				};
				port._close = function() {
					impl._close(this)
				}
			};
			_engine._openIn = function(port, name) {
				var impl = _engine._inMap[name];
				if (!impl) {
					if (_engine._pool.length <= _engine._inArr.length) _engine._pool.push(
						_engine._newPlugin());
					impl = {
						name: name,
						clients: [],
						info: {
							name: name,
							manufacturer: _engine._allIns[name].manufacturer,
							version: _engine._allIns[name].version,
							type: 'MIDI-in',
							sysex: _engine._sysex,
							engine: _engine._type
						},
						_close: function(port) {
							_engine._closeIn(port)
						},
						_closeAll: _closeAll,
						handle: function(t, a) {
							for (var i = 0; i < this.clients.length; i++) {
								var msg = MIDI(a);
								this.clients[i]._emit(msg)
							}
						}
					};
					var makeHandle = function(x) {
						return function(t, a) {
							x.handle(t, a)
						}
					};
					impl.onmidi = makeHandle(impl);
					var plugin = _engine._pool[_engine._inArr.length];
					impl.plugin = plugin;
					_engine._inArr.push(impl);
					_engine._inMap[name] = impl
				}
				if (!impl.open) {
					var s = impl.plugin.MidiInOpen(name, impl.onmidi);
					if (s !== name) {
						if (s) impl.plugin.MidiInClose();
						port._break();
						return
					}
					impl.open = !0
				}
				port._orig._impl = impl;
				_push(impl.clients, port._orig);
				port._info = impl.info;
				port._close = function() {
					impl._close(this)
				}
			};
			_engine._closeOut = function(port) {
				var impl = port._impl;
				_pop(impl.clients, port._orig);
				if (!impl.clients.length && impl.open) {
					impl.open = !1;
					impl.plugin.MidiOutClose()
				}
			};
			_engine._closeIn = function(port) {
				var impl = port._impl;
				_pop(impl.clients, port._orig);
				if (!impl.clients.length && impl.open) {
					impl.open = !1;
					impl.plugin.MidiInClose()
				}
			};
			_engine._close = function() {
				for (var i = 0; i < _engine._inArr.length; i++)
					if (_engine._inArr[i].open) _engine._inArr[i].plugin.MidiInClose();
				_engine._unwatch()
			};
			_engine._watch = function() {
				if (!watcher) watcher = setInterval(function() {
					_engine._refresh()
				}, 250)
			};
			_engine._unwatch = function() {
				if (watcher) clearInterval(watcher);
				watcher = undefined
			}
		}

		function _initNode(obj) {
			_engine._type = 'node';
			_engine._main = obj;
			_engine._pool = [];
			_engine._newPlugin = function() {
				return new obj.MIDI()
			};
			_initEngineJP()
		}

		function _initonPlugin(obj) {
			_engine._type = 'plugin';
			_engine._main = obj;
			_engine._pool = [obj];
			_engine._newPlugin = function() {
				var plg = document.createElement('object');
				plg.style.visibility = 'hidden';
				plg.style.width = '0px';
				obj.style.height = '0px';
				plg.classid = 'CLSID:1ACE1618-1C7D-4561-AEE1-34842AA85E90';
				plg.type = 'audio/x-on';
				document.body.appendChild(plg);
				return plg.ison ? plg : undefined
			};
			_initEngineJP()
		}

		function _initWebMIDI(access, sysex) {
			_engine._type = 'webmidi';
			_engine._version = 43;
			_engine._sysex = !!sysex;
			_engine._access = access;
			_engine._inMap = {};
			_engine._outMap = {};
			_engine._outsW = [];
			_engine._insW = [];
			var watcher;

			function _closeAll() {
				for (var i = 0; i < this.clients.length; i++) this._close(this.clients[i]);
			}
			_engine._refresh = function() {
				_engine._outs = [];
				_engine._ins = [];
				_engine._access.outputs.forEach(function(port) {
					_engine._outs.push({
						type: _engine._type,
						name: port.name,
						manufacturer: port.manufacturer,
						version: port.version
					})
				});
				_engine._access.inputs.forEach(function(port) {
					_engine._ins.push({
						type: _engine._type,
						name: port.name,
						manufacturer: port.manufacturer,
						version: port.version
					})
				});
				_postRefresh()
			};
			_engine._openOut = function(port, name) {
				var impl = _engine._outMap[name];
				if (!impl) {
					impl = {
						name: name,
						clients: [],
						info: {
							name: name,
							manufacturer: _engine._allOuts[name].manufacturer,
							version: _engine._allOuts[name].version,
							type: 'MIDI-out',
							sysex: _engine._sysex,
							engine: _engine._type
						},
						_close: function(port) {
							_engine._closeOut(port)
						},
						_closeAll: _closeAll,
						_receive: function(a) {
							if (impl.dev && a.length) this.dev.send(a.slice());
						}
					}
				}
				var found;
				_engine._access.outputs.forEach(function(dev) {
					if (dev.name === name) found = dev
				});
				if (found) {
					impl.dev = found;
					_engine._outMap[name] = impl;
					port._orig._impl = impl;
					_push(impl.clients, port._orig);
					port._info = impl.info;
					port._receive = function(arg) {
						impl._receive(arg)
					};
					port._close = function() {
						impl._close(this)
					};
					if (impl.dev.open) {
						port._pause();
						impl.dev.open().then(function() {
							port._resume()
						}, function() {
							port._crash()
						})
					}
				} else port._break()
			};
			_engine._openIn = function(port, name) {
				var impl = _engine._inMap[name];
				if (!impl) {
					impl = {
						name: name,
						clients: [],
						info: {
							name: name,
							manufacturer: _engine._allIns[name].manufacturer,
							version: _engine._allIns[name].version,
							type: 'MIDI-in',
							sysex: _engine._sysex,
							engine: _engine._type
						},
						_close: function(port) {
							_engine._closeIn(port)
						},
						_closeAll: _closeAll,
						handle: function(evt) {
							for (var i = 0; i < this.clients.length; i++) {
								var msg = MIDI([].slice.call(evt.data));
								this.clients[i]._emit(msg)
							}
						}
					}
				}
				var found;
				_engine._access.inputs.forEach(function(dev) {
					if (dev.name === name) found = dev
				});
				if (found) {
					impl.dev = found;
					var makeHandle = function(x) {
						return function(evt) {
							x.handle(evt)
						}
					};
					impl.dev.onmidimessage = makeHandle(impl);
					_engine._inMap[name] = impl;
					port._orig._impl = impl;
					_push(impl.clients, port._orig);
					port._info = impl.info;
					port._close = function() {
						impl._close(this)
					};
					if (impl.dev.open) {
						port._pause();
						impl.dev.open().then(function() {
							port._resume()
						}, function() {
							port._crash()
						})
					}
				} else port._break()
			};
			_engine._closeOut = function(port) {
				var impl = port._impl;
				_pop(impl.clients, port._orig);
				if (!impl.clients.length) {
					if (impl.dev && impl.dev.close) impl.dev.close();
					impl.dev = undefined
				}
			};
			_engine._closeIn = function(port) {
				var impl = port._impl;
				_pop(impl.clients, port._orig);
				if (!impl.clients.length) {
					if (impl.dev) {
						impl.dev.onmidimessage = null;
						if (impl.dev.close) impl.dev.close();
					}
					impl.dev = undefined
				}
			};
			_engine._close = function() {
				_engine._unwatch()
			};
			_engine._watch = function() {
				_engine._access.onstatechange = function() {
					watcher = !0;
					_schedule(function() {
						if (watcher) {
							_engine._refresh();
							watcher = !1
						}
					})
				}
			};
			_engine._unwatch = function() {
				_engine._access.onstatechange = undefined
			}
		}

		function _initCRX(msg, ver) {
			_engine._type = 'extension';
			_engine._version = ver;
			_engine._sysex = !0;
			_engine._pool = [];
			_engine._outs = [];
			_engine._ins = [];
			_engine._inArr = [];
			_engine._outArr = [];
			_engine._inMap = {};
			_engine._outMap = {};
			_engine._outsW = [];
			_engine._insW = [];
			_engine.refreshClients = [];
			_engine._msg = msg;
			_engine._newPlugin = function() {
				var plugin = {
					id: _engine._pool.length
				};
				_engine._pool.push(plugin);
				if (!plugin.id) plugin.ready = !0;
				else document.dispatchEvent(new CustomEvent('on-midi', {
					detail: ['new']
				}))
			};
			_engine._newPlugin();
			_engine._refresh = function(client) {
				_engine.refreshClients.push(client);
				client._pause();
				_schedule(function() {
					document.dispatchEvent(new CustomEvent('on-midi', {
						detail: ['refresh']
					}))
				})
			};

			function _closeAll() {
				for (var i = 0; i < this.clients.length; i++) this._close(this.clients[i]);
			}
			_engine._openOut = function(port, name) {
				var impl = _engine._outMap[name];
				if (!impl) {
					if (_engine._pool.length <= _engine._outArr.length) _engine._newPlugin();
					var plugin = _engine._pool[_engine._outArr.length];
					impl = {
						name: name,
						clients: [],
						info: {
							name: name,
							manufacturer: _engine._allOuts[name].manufacturer,
							version: _engine._allOuts[name].version,
							type: 'MIDI-out',
							sysex: _engine._sysex,
							engine: _engine._type
						},
						_start: function() {
							document.dispatchEvent(new CustomEvent('on-midi', {
								detail: ['openout', plugin.id, name]
							}))
						},
						_close: function(port) {
							_engine._closeOut(port)
						},
						_closeAll: _closeAll,
						_receive: function(a) {
							if (a.length) {
								var v = a.slice();
								v.splice(0, 0, 'play', plugin.id);
								document.dispatchEvent(new CustomEvent('on-midi', {
									detail: v
								}))
							}
						}
					};
					impl.plugin = plugin;
					plugin.output = impl;
					_engine._outArr.push(impl);
					_engine._outMap[name] = impl
				}
				port._orig._impl = impl;
				_push(impl.clients, port._orig);
				port._info = impl.info;
				port._receive = function(arg) {
					impl._receive(arg)
				};
				port._close = function() {
					impl._close(this)
				};
				if (!impl.open) {
					port._pause();
					if (impl.plugin.ready) impl._start();
				}
			};
			_engine._openIn = function(port, name) {
				var impl = _engine._inMap[name];
				if (!impl) {
					if (_engine._pool.length <= _engine._inArr.length) _engine._newPlugin();
					var plugin = _engine._pool[_engine._inArr.length];
					impl = {
						name: name,
						clients: [],
						info: {
							name: name,
							manufacturer: _engine._allIns[name].manufacturer,
							version: _engine._allIns[name].version,
							type: 'MIDI-in',
							sysex: _engine._sysex,
							engine: _engine._type
						},
						_start: function() {
							document.dispatchEvent(new CustomEvent('on-midi', {
								detail: ['openin', plugin.id, name]
							}))
						},
						_close: function(port) {
							_engine._closeIn(port)
						},
						_closeAll: _closeAll
					};
					impl.plugin = plugin;
					plugin.input = impl;
					_engine._inArr.push(impl);
					_engine._inMap[name] = impl
				}
				port._orig._impl = impl;
				_push(impl.clients, port._orig);
				port._info = impl.info;
				port._close = function() {
					impl._close(this)
				};
				if (!impl.open) {
					port._pause();
					if (impl.plugin.ready) impl._start();
				}
			};
			_engine._closeOut = function(port) {
				var impl = port._impl;
				_pop(impl.clients, port._orig);
				if (!impl.clients.length && impl.open) {
					impl.open = !1;
					document.dispatchEvent(new CustomEvent('on-midi', {
						detail: ['closeout', impl.plugin.id]
					}))
				}
			};
			_engine._closeIn = function(port) {
				var impl = port._impl;
				_pop(impl.clients, port._orig);
				if (!impl.clients.length && impl.open) {
					impl.open = !1;
					document.dispatchEvent(new CustomEvent('on-midi', {
						detail: ['closein', impl.plugin.id]
					}))
				}
			};
			_engine._close = function() {
				_engine._unwatch()
			};
			var watcher;
			_engine._watch = function() {
				_engine._insW = _engine._ins;
				_engine._outsW = _engine._outs;
				watcher = setInterval(function() {
					document.dispatchEvent(new CustomEvent('on-midi', {
						detail: ['refresh']
					}))
				}, 250)
			};
			_engine._unwatch = function() {
				clearInterval(watcher);
				watcher = undefined
			};
			document.addEventListener('on-midi-msg', function(evt) {
				var i, j, impl;
				var v = evt.detail ? [evt.detail] : undefined;
				if (!v) {
					v = _engine._msg.innerText.split('\n');
					_engine._msg.innerText = '';
					for (i = 0; i < v.length; i++) try {
						v[i] = JSON.parse(v[i])
					} catch (err) {
						v[i] = []
					}
				}
				for (i = 0; i < v.length; i++) {
					var a = v[i];
					if (!a.length) continue;
					if (a[0] === 'refresh') {
						if (a[1].ins) {
							for (j = 0; j < a[1].ins.length; j++) a[1].ins[j].type = _engine._type;
							_engine._ins = a[1].ins
						}
						if (a[1].outs) {
							for (j = 0; j < a[1].outs.length; j++) a[1].outs[j].type = _engine._type;
							_engine._outs = a[1].outs
						}
						_postRefresh();
						for (j = 0; j < _engine.refreshClients.length; j++) _engine.refreshClients[
							j]._resume();
						_engine.refreshClients = []
					} else if (a[0] === 'version') {
						var plugin = _engine._pool[a[1]];
						if (plugin) {
							plugin.ready = !0;
							if (plugin.input) plugin.input._start();
							if (plugin.output) plugin.output._start();
						}
					} else if (a[0] === 'openout') {
						impl = _engine._pool[a[1]].output;
						if (impl) {
							if (a[2] == impl.name) {
								impl.open = !0;
								if (impl.clients)
									for (j = 0; j < impl.clients.length; j++) impl.clients[j]._resume();
							} else if (impl.clients)
								for (j = 0; j < impl.clients.length; j++) impl.clients[j]._crash();
						}
					} else if (a[0] === 'openin') {
						impl = _engine._pool[a[1]].input;
						if (impl) {
							if (a[2] == impl.name) {
								impl.open = !0;
								if (impl.clients)
									for (j = 0; j < impl.clients.length; j++) impl.clients[j]._resume();
							} else if (impl.clients)
								for (j = 0; j < impl.clients.length; j++) impl.clients[j]._crash();
						}
					} else if (a[0] === 'midi') {
						impl = _engine._pool[a[1]].input;
						if (impl && impl.clients) {
							for (j = 0; j < impl.clients.length; j++) {
								var msg = MIDI(a.slice(3));
								impl.clients[j]._emit(msg)
							}
						}
					}
				}
			})
		}
		var JZZ = function(opt) {
			if (!_jzz) _initJZZ(opt);
			return _jzz._thenable()
		};
		JZZ.JZZ = JZZ;
		JZZ.version = _version;
		JZZ.info = function() {
			return _J.prototype.info()
		};

		function Widget(arg) {
			var self = new _M();
			if (arg instanceof Object) _for(arg, function(k) {
				self[k] = arg[k]
			});
			self._resume();
			return self
		}
		JZZ.Widget = Widget;
		_J.prototype.Widget = JZZ.Widget;
		JZZ.addMidiIn = function(name, widget) {
			var info = _clone(widget._info || {});
			info.name = name;
			info.type = info.type || 'javascript';
			info.manufacturer = info.manufacturer || 'virtual';
			info.version = info.version || '0.0';
			var engine = {
				_info: function() {
					return info
				},
				_openIn: function(port) {
					port._pause();
					port._info = _clone(info);
					port._close = function() {
						widget.disconnect(port)
					};
					widget.connect(port);
					port._resume()
				}
			};
			return JZZ.lib.registerMidiIn(name, engine)
		};
		_J.prototype.addMidiIn = JZZ.addMidiIn;
		JZZ.addMidiOut = function(name, widget) {
			var info = _clone(widget._info || {});
			info.name = name;
			info.type = info.type || 'javascript';
			info.manufacturer = info.manufacturer || 'virtual';
			info.version = info.version || '0.0';
			var engine = {
				_info: function() {
					return info
				},
				_openOut: function(port) {
					port._pause();
					port._info = _clone(info);
					port._close = function() {
						port.disconnect()
					};
					_connect.apply(port, [widget]);
					port._resume()
				}
			};
			return JZZ.lib.registerMidiOut(name, engine)
		};
		_J.prototype.addMidiOut = JZZ.addMidiOut;
		JZZ.removeMidiOut = function(name) {
			return JZZ.lib.unregisterMidiOut(name)
		};
		_J.prototype.removeMidiOut = JZZ.removeMidiOut;
		JZZ.removeMidiIn = function(name) {
			return JZZ.lib.unregisterMidiIn(name)
		};
		_J.prototype.removeMidiIn = JZZ.removeMidiIn;
		JZZ.maskMidiIn = function(name) {
			_insM[name] = !0
		};
		_J.prototype.maskMidiIn = JZZ.maskMidiIn;
		JZZ.unmaskMidiIn = function(name) {
			delete _insM[name]
		};
		_J.prototype.unmaskMidiIn = JZZ.unmaskMidiIn;
		JZZ.maskMidiOut = function(name) {
			_outsM[name] = !0
		};
		_J.prototype.maskMidiOut = JZZ.maskMidiOut;
		JZZ.unmaskMidiOut = function(name) {
			delete _outsM[name]
		};
		_J.prototype.unmaskMidiOut = JZZ.unmaskMidiOut;

		function SMPTE() {
			var self = this instanceof SMPTE ? this : self = new SMPTE();
			SMPTE.prototype.reset.apply(self, arguments);
			return self
		}
		SMPTE.prototype.reset = function(arg) {
			if (arg instanceof SMPTE) {
				this.setType(arg.getType());
				this.setHour(arg.getHour());
				this.setMinute(arg.getMinute());
				this.setSecond(arg.getSecond());
				this.setFrame(arg.getFrame());
				this.setQuarter(arg.getQuarter());
				return this
			}
			var arr = arg instanceof Array ? arg : arguments;
			this.setType(arr[0]);
			this.setHour(arr[1]);
			this.setMinute(arr[2]);
			this.setSecond(arr[3]);
			this.setFrame(arr[4]);
			this.setQuarter(arr[5]);
			return this
		};

		function _fixDropFrame() {
			if (this.type == 29.97 && !this.second && this.frame < 2 && this.minute %
				10) this.frame = 2
		}
		SMPTE.prototype.isFullFrame = function() {
			return this.quarter == 0 || this.quarter == 4
		};
		SMPTE.prototype.getType = function() {
			return this.type
		};
		SMPTE.prototype.getHour = function() {
			return this.hour
		};
		SMPTE.prototype.getMinute = function() {
			return this.minute
		};
		SMPTE.prototype.getSecond = function() {
			return this.second
		};
		SMPTE.prototype.getFrame = function() {
			return this.frame
		};
		SMPTE.prototype.getQuarter = function() {
			return this.quarter
		};
		SMPTE.prototype.setType = function(x) {
			if (typeof x == 'undefined' || x == 24) this.type = 24;
			else if (x == 25) this.type = 25;
			else if (x == 29.97) {
				this.type = 29.97;
				_fixDropFrame.apply(this)
			} else if (x == 30) this.type = 30;
			else throw RangeError('Bad SMPTE frame rate: ' + x);
			if (this.frame >= this.type) this.frame = this.type - 1;
			return this
		};
		SMPTE.prototype.setHour = function(x) {
			if (typeof x == 'undefined') x = 0;
			if (x != parseInt(x) || x < 0 || x >= 24) throw RangeError(
				'Bad SMPTE hours value: ' + x);
			this.hour = x;
			return this
		};
		SMPTE.prototype.setMinute = function(x) {
			if (typeof x == 'undefined') x = 0;
			if (x != parseInt(x) || x < 0 || x >= 60) throw RangeError(
				'Bad SMPTE minutes value: ' + x);
			this.minute = x;
			_fixDropFrame.apply(this);
			return this
		};
		SMPTE.prototype.setSecond = function(x) {
			if (typeof x == 'undefined') x = 0;
			if (x != parseInt(x) || x < 0 || x >= 60) throw RangeError(
				'Bad SMPTE seconds value: ' + x);
			this.second = x;
			_fixDropFrame.apply(this);
			return this
		};
		SMPTE.prototype.setFrame = function(x) {
			if (typeof x == 'undefined') x = 0;
			if (x != parseInt(x) || x < 0 || x >= this.type) throw RangeError(
				'Bad SMPTE frame number: ' + x);
			this.frame = x;
			_fixDropFrame.apply(this);
			return this
		};
		SMPTE.prototype.setQuarter = function(x) {
			if (typeof x == 'undefined') x = 0;
			if (x != parseInt(x) || x < 0 || x >= 8) throw RangeError(
				'Bad SMPTE quarter frame: ' + x);
			this.quarter = x;
			return this
		};
		SMPTE.prototype.incrFrame = function() {
			this.frame++;
			if (this.frame >= this.type) {
				this.frame = 0;
				this.second++;
				if (this.second >= 60) {
					this.second = 0;
					this.minute++;
					if (this.minute >= 60) {
						this.minute = 0;
						this.hour = this.hour >= 23 ? 0 : this.hour + 1
					}
				}
			}
			_fixDropFrame.apply(this);
			return this
		};
		SMPTE.prototype.decrFrame = function() {
			if (!this.second && this.frame == 2 && this.type == 29.97 && this.minute %
				10) this.frame = 0;
			this.frame--;
			if (this.frame < 0) {
				this.frame = this.type == 29.97 ? 29 : this.type - 1;
				this.second--;
				if (this.second < 0) {
					this.second = 59;
					this.minute--;
					if (this.minute < 0) {
						this.minute = 59;
						this.hour = this.hour ? this.hour - 1 : 23
					}
				}
			}
			return this
		};
		SMPTE.prototype.incrQF = function() {
			this.backwards = !1;
			this.quarter = (this.quarter + 1) & 7;
			if (this.quarter == 0 || this.quarter == 4) this.incrFrame();
			return this
		};
		SMPTE.prototype.decrQF = function() {
			this.backwards = !0;
			this.quarter = (this.quarter + 7) & 7;
			if (this.quarter == 3 || this.quarter == 7) this.decrFrame();
			return this
		};

		function _825(a) {
			return [
				[24, 25, 29.97, 30][(a[7] >> 1) & 3], ((a[7] & 1) << 4) | a[6], (a[5] <<
					4) | a[4], (a[3] << 4) | a[2], (a[1] << 4) | a[0]
			]
		}
		SMPTE.prototype.read = function(m) {
			if (!(m instanceof MIDI)) m = MIDI.apply(null, arguments);
			if (m[0] == 0xf0 && m[1] == 0x7f && m[3] == 1 && m[4] == 1 && m[9] == 0xf7) {
				this.type = [24, 25, 29.97, 30][(m[5] >> 5) & 3];
				this.hour = m[5] & 31;
				this.minute = m[6];
				this.second = m[7];
				this.frame = m[8];
				this.quarter = 0;
				this._ = undefined;
				this._b = undefined;
				this._f = undefined;
				return !0
			}
			if (m[0] == 0xf1 && typeof m[1] != 'undefined') {
				var q = m[1] >> 4;
				var n = m[1] & 15;
				if (q == 0) {
					if (this._ == 7) {
						if (this._f == 7) {
							this.reset(_825(this._a));
							this.incrFrame()
						}
						this.incrFrame()
					}
				} else if (q == 3) {
					if (this._ == 4) {
						this.decrFrame()
					}
				} else if (q == 4) {
					if (this._ == 3) {
						this.incrFrame()
					}
				} else if (q == 7) {
					if (this._ === 0) {
						if (this._b === 0) {
							this.reset(_825(this._a));
							this.decrFrame()
						}
						this.decrFrame()
					}
				}
				if (!this._a) this._a = [];
				this._a[q] = n;
				this._f = this._f === q - 1 || q == 0 ? q : undefined;
				this._b = this._b === q + 1 || q == 7 ? q : undefined;
				this._ = q;
				this.quarter = q;
				return !0
			}
			return !1
		};

		function _mtc(t) {
			if (!t.backwards && t.quarter >= 4) t.decrFrame();
			else if (t.backwards && t.quarter < 4) t.incrFrame();
			var ret;
			switch (t.quarter >> 1) {
				case 0:
					ret = t.frame;
					break;
				case 1:
					ret = t.second;
					break;
				case 2:
					ret = t.minute;
					break;
				default:
					ret = t.hour
			}
			if (t.quarter & 1) ret >>= 4;
			else ret &= 15;
			if (t.quarter == 7) {
				if (t.type == 25) ret |= 2;
				else if (t.type == 29.97) ret |= 4;
				else if (t.type == 30) ret |= 6
			}
			if (!t.backwards && t.quarter >= 4) t.incrFrame();
			else if (t.backwards && t.quarter < 4) t.decrFrame();
			return ret | (t.quarter << 4)
		}

		function _hrtype(t) {
			if (t.type == 25) return t.hour | 0x20;
			if (t.type == 29.97) return t.hour | 0x40;
			if (t.type == 30) return t.hour | 0x60;
			return t.hour
		}

		function _dec(x) {
			return x < 10 ? '0' + x : x
		}

		function _smptetxt(x) {
			var arr = [];
			for (var i = 0; i < x.length; i++) arr[i] = _dec(i ? x[i] : x[i] & 0x1f);
			return arr.join(':')
		}
		SMPTE.prototype.toString = function() {
			return _smptetxt([this.hour, this.minute, this.second, this.frame])
		};
		JZZ.SMPTE = SMPTE;
		_J.prototype.SMPTE = SMPTE;

		function MIDI(arg) {
			var self = this instanceof MIDI ? this : self = new MIDI();
			var i;
			if (arg instanceof MIDI) {
				self._from = arg._from.slice();
				_for(arg, function(i) {
					if (i != '_from') self[i] = arg[i]
				});
				return self
			} else self._from = [];
			if (typeof arg == 'undefined') return self;
			var arr = arg instanceof Array ? arg : arguments;
			for (i = 0; i < arr.length; i++) {
				n = arr[i];
				if (i == 1) {
					if (self[0] >= 0x80 && self[0] <= 0xAF) n = MIDI.noteValue(n);
					if (self[0] >= 0xC0 && self[0] <= 0xCF) n = MIDI.programValue(n);
				}
				if (n != parseInt(n) || n < 0 || n > 255) _throw(arr[i]);
				self.push(n)
			}
			return self
		}
		MIDI.prototype = [];
		MIDI.prototype.constructor = MIDI;
		MIDI.prototype.isMidi = function() {
			return 1
		};
		var _noteNum = {};
		MIDI.noteValue = function(x) {
			return typeof x == 'undefined' ? undefined : _noteNum[x.toString().toLowerCase()]
		};
		MIDI.programValue = function(x) {
			return x
		};
		MIDI.octaveValue = function(x) {
			var n = _noteNum[x.toString().toLowerCase()];
			if (typeof n == 'undefined') n = _noteNum[x.toString().toLowerCase() + '1'];
			return typeof n == 'undefined' ? undefined : n % 12
		};
		MIDI.freq = function(n, a) {
			if (typeof a == 'undefined') a = 440.0;
			_float(a);
			if (n != parseFloat(n)) n = _7bn(n);
			return (a * Math.pow(2, (n - 69.0) / 12.0))
		};

		function _float(x) {
			if (x != parseFloat(x)) throw TypeError('Not a number: ' + x);
		}
		MIDI.shift = function(f, f0) {
			if (typeof f0 == 'undefined') f0 = 440;
			_float(f);
			_float(f0);
			return Math.log2(f / f0) * 12
		};
		MIDI.midi = function(f, f0) {
			if (f != parseFloat(f)) return _7bn(f);
			return MIDI.shift(f, f0) + 69
		};
		MIDI.to7b = function(x) {
			_float(x);
			return x <= 0 ? 0 : x >= 1 ? 0x7f : Math.floor(x * 0x80)
		};
		MIDI.to14b = function(x) {
			_float(x);
			return x <= 0 ? 0 : x >= 1 ? 0x3fff : Math.floor(x * 0x4000)
		};
		MIDI.to21b = function(x) {
			if (typeof x == 'undefined') return 0x1fffff;
			_float(x);
			if (x <= 0) return 0;
			x = (Math.floor(x) << 14) + MIDI.to14b(x - Math.floor(x));
			return x < 0x1fffff ? x : 0x1ffffe
		};
		MIDI.to32b = function(x) {
			_float(x);
			return x <= 0 ? 0 : x >= 1 ? 0xffffffff : Math.floor(x * 0x100000000)
		};

		function _MIDI() {}
		_MIDI.prototype = MIDI;
		MIDI._sxid = 0x7f;
		MIDI.sxId = function(id) {
			if (typeof id == 'undefined') id = MIDI._sxid;
			if (id == this._sxid) return this;
			id = _7b(id);
			var ret = new _MIDI();
			ret._ch = this._ch;
			ret._sxid = id;
			return ret
		};
		MIDI.ch = function(c) {
			if (c == this._ch || typeof c == 'undefined' && typeof this._ch ==
				'undefined') return this;
			var ret = new _MIDI();
			if (typeof c != 'undefined') c = _ch(c);
			ret._ch = c;
			ret._sxid = this._sxid;
			return ret
		};
		var _noteMap = {
			c: 0,
			d: 2,
			e: 4,
			f: 5,
			g: 7,
			a: 9,
			b: 11,
			h: 11
		};
		_for(_noteMap, function(k) {
			for (n = 0; n < 12; n++) {
				m = _noteMap[k] + n * 12;
				if (m > 127) break;
				_noteNum[k + n] = m;
				_noteNum[k + '♮' + n] = m;
				if (m > 0) {
					_noteNum[k + 'b' + n] = m - 1;
					_noteNum[k + '♭' + n] = m - 1;
					_noteNum[k + 'bb' + n] = m - 2;
					_noteNum[k + '♭♭' + n] = m - 2;
					_noteNum[k + '𝄫' + n] = m - 2
				}
				if (m < 127) {
					_noteNum[k + '#' + n] = m + 1;
					_noteNum[k + '♯' + n] = m + 1;
					_noteNum[k + '##' + n] = m + 2;
					_noteNum[k + '♯♯' + n] = m + 2;
					_noteNum[k + '𝄪' + n] = m + 2
				}
			}
		});
		for (n = 0; n < 128; n++) _noteNum[n] = n;

		function _throw(x) {
			throw RangeError('Bad MIDI value: ' + x)
		}

		function _bad(x) {
			throw TypeError('Invalid value: ' + x)
		}

		function _oor(x) {
			throw RangeError('Out of range: ' + x)
		}

		function _ch(c) {
			_validateChannel(c);
			return parseInt(c)
		}

		function _4b(n) {
			if (n != parseInt(n) || n < 0 || n > 0xf) throw RangeError(
				'Expected a 4-bit value: ' + n);
			return parseInt(n)
		}

		function _7b(n, m) {
			if (n != parseInt(n) || n < 0 || n > 0x7f) _throw(typeof m == 'undefined' ?
				n : m);
			return parseInt(n)
		}

		function _8b(n) {
			if (n != parseInt(n) || n < 0 || n > 0xff) _throw(n);
			return parseInt(n)
		}

		function _14b(n) {
			if (n != parseInt(n) || n < 0 || n > 0x3fff) _throw(n);
			return parseInt(n)
		}

		function _16b(n) {
			if (n != parseInt(n) || n < 0 || n > 0xffff) throw RangeError(
				'Expected a 16-bit value: ' + n);
			return parseInt(n)
		}

		function _20b(n) {
			if (n != parseInt(n) || n < 0 || n > 0xfffff) throw RangeError(
				'Expected a 20-bit value: ' + n);
			return parseInt(n)
		}

		function _21b(n) {
			if (n != parseInt(n) || n < 0 || n > 0x1fffff) _throw(n);
			return parseInt(n)
		}

		function _32b(n) {
			if (n != parseInt(n) || n < 0 || n > 0xffffffff) _throw(n);
			return parseInt(n)
		}

		function _7bn(n) {
			return _7b(MIDI.noteValue(n), n)
		}

		function _lsb(n) {
			return _14b(n) & 0x7f
		}

		function _msb(n) {
			return _14b(n) >> 7
		}

		function _8bs(s) {
			s = '' + s;
			for (var i = 0; i < s.length; i++)
				if (s.charCodeAt(i) > 255) _throw(s[i]);
			return s
		}

		function _to777(n) {
			return [n >> 14, (n >> 7) & 0x7f, n & 0x7f]
		}

		function _01(x, y) {
			if (x != parseFloat(x)) _bad(typeof y == 'undefined' ? x : y);
			if (x < 0 || x > 1) _oor(typeof y == 'undefined' ? x : y);
			return parseFloat(x)
		}

		function _rt(b) {
			return typeof b != 'undefined' && !b ? 0x7E : 0x7F
		}

		function _ntu(x) {
			var k, m;
			var kkk = [];
			var vvv = {};
			_for(x, function(k) {
				m = _21b(x[k]);
				k = _7bn(k);
				if (k in vvv) throw RangeError('Duplicate MIDI value: ' + k);
				kkk.push(k);
				vvv[k] = m
			});
			kkk.sort();
			var out = [kkk.length];
			for (k = 0; k < kkk.length; k++) out = out.concat([kkk[k]], _to777(vvv[kkk[
				k]]));
			return out
		}

		function _f2ntu(x) {
			var out = {};
			_for(x, function(k) {
				out[k] = MIDI.to21b(x[k] == parseFloat(x[k]) ? x[k] : _7bn(x[k]))
			});
			return out
		}

		function _hz2ntu(x) {
			var out = {};
			_for(x, function(k) {
				out[k] = MIDI.to21b(MIDI.midi(x[k]))
			});
			return out
		}

		function _12x7(a) {
			var out = [];
			if (!(a instanceof Array) || a.length != 12) throw TypeError(
				'Expected an array of size 12');
			for (var i = 0; i < 12; i++) out.push(_7b(a[i]));
			return out
		}

		function _12x14(a) {
			var out = [];
			if (!(a instanceof Array) || a.length != 12) throw TypeError(
				'Expected an array of size 12');
			for (var i = 0; i < 12; i++) {
				out.push(_msb(a[i]));
				out.push(_lsb(a[i]))
			}
			return out
		}
		var _helperMPE = {
			noteOff: function(c, n, v) {
				if (typeof v == 'undefined') v = 64;
				return [0x80 + _ch(c), _7bn(n), _7b(v)]
			},
			noteOn: function(c, n, v) {
				if (typeof v == 'undefined') v = 127;
				return [0x90 + _ch(c), _7bn(n), _7b(v)]
			},
			aftertouch: function(c, n, v) {
				return [0xA0 + _ch(c), _7bn(n), _7b(v)]
			}
		};
		var _helperCH = {
			control: function(c, n, v) {
				return [0xB0 + _ch(c), _7b(n), _7b(v)]
			},
			program: function(c, n) {
				return [0xC0 + _ch(c), _7b(MIDI.programValue(n), n)]
			},
			pressure: function(c, n) {
				return [0xD0 + _ch(c), _7b(n)]
			},
			pitchBend: function(c, n, l) {
				return typeof l == 'undefined' ? [0xE0 + _ch(c), _lsb(n), _msb(n)] : [
					0xE0 + _ch(c), _7b(l), _7b(n)
				]
			},
			pitchBendF: function(c, x) {
				return _helperCH.pitchBend(c, MIDI.to14b((x + 1) / 2))
			},
			bankMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x00, _7b(n)]
			},
			bankLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x20, _7b(n)]
			},
			modMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x01, _7b(n)]
			},
			modLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x21, _7b(n)]
			},
			breathMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x02, _7b(n)]
			},
			breathLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x22, _7b(n)]
			},
			footMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x04, _7b(n)]
			},
			footLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x24, _7b(n)]
			},
			portamentoMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x05, _7b(n)]
			},
			portamentoLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x25, _7b(n)]
			},
			dataMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x06, _7b(n)]
			},
			dataLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x26, _7b(n)]
			},
			volumeMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x07, _7b(n)]
			},
			volumeLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x27, _7b(n)]
			},
			balanceMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x08, _7b(n)]
			},
			balanceLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x28, _7b(n)]
			},
			panMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x0A, _7b(n)]
			},
			panLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x2A, _7b(n)]
			},
			expressionMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x0B, _7b(n)]
			},
			expressionLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x2B, _7b(n)]
			},
			damper: function(c, b) {
				if (typeof b == 'undefined') b = !0;
				return [0xB0 + _ch(c), 0x40, b ? 127 : 0]
			},
			portamento: function(c, b) {
				if (typeof b == 'undefined') b = !0;
				return [0xB0 + _ch(c), 0x41, b ? 127 : 0]
			},
			sostenuto: function(c, b) {
				if (typeof b == 'undefined') b = !0;
				return [0xB0 + _ch(c), 0x42, b ? 127 : 0]
			},
			soft: function(c, b) {
				if (typeof b == 'undefined') b = !0;
				return [0xB0 + _ch(c), 0x43, b ? 127 : 0]
			},
			legato: function(c, b) {
				if (typeof b == 'undefined') b = !0;
				return [0xB0 + _ch(c), 0x44, b ? 127 : 0]
			},
			hold2: function(c, b) {
				if (typeof b == 'undefined') b = !0;
				return [0xB0 + _ch(c), 0x45, b ? 127 : 0]
			},
			soundVariation: function(c, n) {
				return [0xB0 + _ch(c), 0x46, _7bn(n)]
			},
			filterResonance: function(c, n) {
				return [0xB0 + _ch(c), 0x47, _7bn(n)]
			},
			releaseTime: function(c, n) {
				return [0xB0 + _ch(c), 0x48, _7bn(n)]
			},
			attackTime: function(c, n) {
				return [0xB0 + _ch(c), 0x49, _7bn(n)]
			},
			brightness: function(c, n) {
				return [0xB0 + _ch(c), 0x4A, _7bn(n)]
			},
			decayTime: function(c, n) {
				return [0xB0 + _ch(c), 0x4B, _7bn(n)]
			},
			vibratoRate: function(c, n) {
				return [0xB0 + _ch(c), 0x4C, _7bn(n)]
			},
			vibratoDepth: function(c, n) {
				return [0xB0 + _ch(c), 0x4D, _7bn(n)]
			},
			vibratoDelay: function(c, n) {
				return [0xB0 + _ch(c), 0x4E, _7bn(n)]
			},
			ptc: function(c, n) {
				return [0xB0 + _ch(c), 0x54, _7bn(n)]
			},
			dataIncr: function(c) {
				return [0xB0 + _ch(c), 0x60, 0]
			},
			dataDecr: function(c) {
				return [0xB0 + _ch(c), 0x61, 0]
			},
			nrpnLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x62, _7b(n)]
			},
			nrpnMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x63, _7b(n)]
			},
			rpnLSB: function(c, n) {
				return [0xB0 + _ch(c), 0x64, _7b(n)]
			},
			rpnMSB: function(c, n) {
				return [0xB0 + _ch(c), 0x65, _7b(n)]
			},
			allSoundOff: function(c) {
				return [0xB0 + _ch(c), 0x78, 0]
			},
			resetAllControllers: function(c) {
				return [0xB0 + _ch(c), 0x79, 0]
			},
			localControl: function(c, b) {
				if (typeof b == 'undefined') b = !0;
				return [0xB0 + _ch(c), 0x7a, b ? 127 : 0]
			},
			allNotesOff: function(c) {
				return [0xB0 + _ch(c), 0x7b, 0]
			},
			omni: function(c, b) {
				if (typeof b == 'undefined') b = !0;
				return [0xB0 + _ch(c), b ? 0x7d : 0x7c, 0]
			},
			mono: function(c, n) {
				if (typeof n == 'undefined') n = 1;
				return [0xB0 + _ch(c), 0x7e, _7b(n)]
			},
			poly: function(c) {
				return [0xB0 + _ch(c), 0x7f, 0]
			}
		};

		function _splitMasterTuning(a, b, c, d) {
			if (typeof b != 'undefined') return [_7b(a), _7b(b), _7b(c), _7b(d)];
			if (a != parseInt(a) || a < 0 || a > 0xffff) _bad(a);
			a = parseInt(a);
			return [(a >> 12) & 0xf, (a >> 8) & 0xf, (a >> 4) & 0xf, a & 0xf]
		}

		function _gsxg16b(x) {
			_float(x);
			x = Math.round(x * 0x10000 + 0x4000);
			return x < 0 ? 0 : x > 0xffff ? 0xffff : x
		}
		var _helperNC = {
			mtc: function(t) {
				return [0xF1, _mtc(t)]
			},
			songPosition: function(n, l) {
				return typeof l == 'undefined' ? [0xF2, _lsb(n), _msb(n)] : [0xF2, _7b(l),
					_7b(n)
				]
			},
			songSelect: function(n) {
				return [0xF3, _7b(n)]
			},
			tune: function() {
				return [0xF6]
			},
			clock: function() {
				return [0xF8]
			},
			start: function() {
				return [0xFA]
			},
			'continue': function() {
				return [0xFB]
			},
			stop: function() {
				return [0xFC]
			},
			active: function() {
				return [0xFE]
			},
			reset: function() {
				return [0xFF]
			}
		};
		var _helperSX = {
			sxIdRequest: function() {
				return [0xF0, 0x7E, this._sxid, 0x06, 0x01, 0xF7]
			},
			sxTuningDumpRequest: function(n, k) {
				return typeof k == 'undefined' ? [0xF0, 0x7E, this._sxid, 0x08, 0x00,
					_7b(n), 0xF7
				] : [0xF0, 0x7E, this._sxid, 0x08, 0x03, _7b(n), _7b(k), 0xF7]
			},
			sxFullFrame: function(t) {
				return [0xF0, 0x7F, this._sxid, 0x01, 0x01, _hrtype(t), t.getMinute(), t
					.getSecond(), t.getFrame(), 0xF7
				]
			},
			sxMasterVolume: function(n, l) {
				return typeof l == 'undefined' ? [0xF0, 0x7F, this._sxid, 0x04, 0x01,
					_lsb(n), _msb(n), 0xF7
				] : [0xF0, 0x7F, this._sxid, 0x04, 0x01, _7b(l), _7b(n), 0xF7]
			},
			sxMasterVolumeF: function(x) {
				return _helperSX.sxMasterVolume.call(this, MIDI.to14b(_01(x)))
			},
			sxMasterFineTuning: function(n, l) {
				return typeof l == 'undefined' ? [0xF0, 0x7F, this._sxid, 0x04, 0x03,
					_lsb(n), _msb(n), 0xF7
				] : [0xF0, 0x7F, this._sxid, 0x04, 0x03, _7b(l), _7b(n), 0xF7]
			},
			sxMasterFineTuningF: function(x) {
				return _helperSX.sxMasterFineTuning.call(this, MIDI.to14b(_01((x % 1 + 1) /
					2, x)))
			},
			sxMasterCoarseTuning: function(n) {
				return [0xF0, 0x7F, this._sxid, 0x04, 0x04, 0x00, _7b(n), 0xF7]
			},
			sxMasterCoarseTuningF: function(x) {
				return _helperSX.sxMasterCoarseTuning.call(this, 0x40 + (x - x % 1))
			},
			sxNoteTuning: function(a, b, c, d) {
				return b == parseInt(b) ? [0xF0, _rt(d), this._sxid, 0x08, 0x07, _7b(a),
						_7b(b)
					].concat(_ntu(c), [0xF7]) : [0xF0, 0x7F, this._sxid, 0x08, 0x02, _7b(a)]
					.concat(_ntu(b), [0xF7])
			},
			sxNoteTuningF: function(a, b, c, d) {
				return b == parseInt(b) ? _helperSX.sxNoteTuning.call(this, a, b, _f2ntu(
					c), d) : _helperSX.sxNoteTuning.call(this, a, _f2ntu(b))
			},
			sxNoteTuningHZ: function(a, b, c, d) {
				return b == parseInt(b) ? _helperSX.sxNoteTuning.call(this, a, b,
					_hz2ntu(c), d) : _helperSX.sxNoteTuning.call(this, a, _hz2ntu(b))
			},
			sxScaleTuning1: function(a, b, c) {
				return a == parseInt(a) ? [0xF0, _rt(c), this._sxid, 0x08, 0x08].concat(
					_to777(_16b(a)), _12x7(b), [0xF7]) : _helperSX.sxScaleTuning1.call(
					this, 0xffff, a, b)
			},
			sxScaleTuning1F: function(a, b, c) {
				if (a != parseInt(a)) return _helperSX.sxScaleTuning1F.call(this, 0xffff,
					a, b);
				var v = [];
				for (var i = 0; i < b.length; i++) {
					if (b[i] < -0.64 || b[i] > 0.63) throw RangeError('Out of range: ' + b[
						i]);
					v.push(Math.floor(b[i] * 100 + 64))
				}
				return _helperSX.sxScaleTuning1.call(this, a, v, c)
			},
			sxScaleTuning2: function(a, b, c) {
				return a == parseInt(a) ? [0xF0, _rt(c), this._sxid, 0x08, 0x09].concat(
					_to777(_16b(a)), _12x14(b), [0xF7]) : _helperSX.sxScaleTuning2.call(
					this, 0xffff, a, b)
			},
			sxScaleTuning2F: function(a, b, c) {
				if (a != parseInt(a)) return _helperSX.sxScaleTuning2F.call(this, 0xffff,
					a, b);
				var v = [];
				for (var i = 0; i < b.length; i++) {
					var x = (b[i] + 1) / 2;
					if (x < -1 || x > 1) throw RangeError('Out of range: ' + b[i]);
					v.push(MIDI.to14b((b[i] + 1) / 2))
				}
				return _helperSX.sxScaleTuning2.call(this, a, v, c)
			},
			sxGM: function(gm) {
				if (typeof gm == 'undefined') gm = 1;
				return [0xF0, 0x7E, this._sxid, 0x09, gm ? gm == 2 ? 3 : 1 : 2, 0xf7]
			},
			sxGS: function(arg) {
				var arr = typeof arg == 'undefined' ? [0x40, 0, 0x7F, 0] : arg instanceof Array ?
					arg : arguments;
				var c = 0;
				var a = [0xf0, 0x41, this._sxid, 0x42, 0x12];
				for (var i = 0; i < arr.length; i++) {
					var x = _7b(arr[i]);
					a.push(x);
					c += x
				}
				c %= 128;
				a.push(c ? 128 - c : 0);
				a.push(0xf7);
				return a
			},
			sxXG: function(arg) {
				var arr = typeof arg == 'undefined' ? [0, 0, 0x7E, 0] : arg instanceof Array ?
					arg : arguments;
				var sxid = this._sxid == 0x7f ? 0 : this._sxid;
				if (sxid > 15) _throw('Bad Yamaha device number: ' + sxid);
				var a = [0xf0, 0x43, 16 + sxid, 0x4c];
				for (var i = 0; i < arr.length; i++) a.push(_7b(arr[i]));
				a.push(0xf7);
				return a
			},
			sxMidiSoft: function(n, s) {
				var a = [0xf0, 0x00, 0x20, 0x24, 0x00, _7b(n || 0)];
				s = typeof s == 'undefined' ? '' : '' + s;
				for (var i = 0; i < s.length; i++) a.push(_7b(s.charCodeAt(i)));
				a.push(0xf7);
				return a
			},
			gsMasterVolume: function(n) {
				return _helperSX.sxGS.call(this, [0x40, 0, 4, _7b(n)])
			},
			gsMasterVolumeF: function(x) {
				return _helperSX.gsMasterVolume.call(this, MIDI.to7b(_01(x)))
			},
			gsMasterFineTuning: function(a, b, c, d) {
				a = _splitMasterTuning(a, b, c, d);
				return _helperSX.sxGS.call(this, [0x40, 0, 0, a[0], a[1], a[2], a[3]])
			},
			gsMasterFineTuningF: function(x) {
				return _helperSX.gsMasterFineTuning.call(this, _gsxg16b(x % 1))
			},
			gsMasterCoarseTuning: function(n) {
				return _helperSX.sxGS.call(this, [0x40, 0, 5, _7b(n)])
			},
			gsMasterCoarseTuningF: function(x) {
				return _helperSX.gsMasterCoarseTuning.call(this, 0x40 + (x - x % 1))
			},
			gsOctaveTuning: function(c, n, x) {
				return _helperSX.sxGS.call(this, [0x40, 0x10 + [1, 2, 3, 4, 5, 6, 7, 8,
					9, 0, 11, 12, 13, 14, 15
				][_ch(c)], 0x40 + MIDI.octaveValue(n), _7b(x)])
			},
			gsOctaveTuningF: function(c, n, x) {
				if (x < -0.64 || x > 0.63) throw RangeError('Out of range: ' + x);
				return _helperSX.gsOctaveTuning.call(this, c, n, Math.floor(x * 100 + 64))
			},
			xgMasterVolume: function(n) {
				return _helperSX.sxXG.call(this, [0, 0, 4, _7b(n)])
			},
			xgMasterVolumeF: function(x) {
				return _helperSX.xgMasterVolume.call(this, MIDI.to7b(_01(x)))
			},
			xgMasterFineTuning: function(a, b, c, d) {
				a = _splitMasterTuning(a, b, c, d);
				return _helperSX.sxXG.call(this, [0, 0, 0, a[0], a[1], a[2], a[3]])
			},
			xgMasterFineTuningF: function(x) {
				return _helperSX.xgMasterFineTuning.call(this, _gsxg16b(x % 1))
			},
			xgMasterCoarseTuning: function(n) {
				return _helperSX.sxXG.call(this, [0, 0, 6, _7b(n)])
			},
			xgMasterCoarseTuningF: function(x) {
				return _helperSX.xgMasterCoarseTuning.call(this, 0x40 + (x - x % 1))
			},
			xgOctaveTuning: function(c, n, x) {
				return _helperSX.sxXG.call(this, [8, _ch(c), 0x41 + MIDI.octaveValue(n),
					_7b(x)
				])
			},
			xgOctaveTuningF: function(c, n, x) {
				if (x < -0.64 || x > 0.63) throw RangeError('Out of range: ' + x);
				return _helperSX.xgOctaveTuning.call(this, c, n, Math.floor(x * 100 + 64))
			}
		};
		_helperSX.sxScaleTuning = _helperSX.sxScaleTuning2;
		_helperSX.sxScaleTuningF = _helperSX.sxScaleTuning2F;
		_helperSX.sxMasterTranspose = _helperSX.sxMasterCoarseTuning;
		_helperSX.sxMasterTransposeF = _helperSX.sxMasterCoarseTuningF;
		_helperSX.gsMasterTranspose = _helperSX.gsMasterCoarseTuning;
		_helperSX.gsMasterTransposeF = _helperSX.gsMasterCoarseTuningF;
		_helperSX.xgMasterTranspose = _helperSX.xgMasterCoarseTuning;
		_helperSX.xgMasterTransposeF = _helperSX.xgMasterCoarseTuningF;
		var _helperGCH = {
			bank: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.bankMSB(c, _msb(m)),
					_helperCH.bankLSB(c, _lsb(m))
				] : [_helperCH.bankMSB(c, m), _helperCH.bankLSB(c, l)]
			},
			modF: function(c, x) {
				return _helperGCH.mod(c, MIDI.to14b(x))
			},
			mod: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.modMSB(c, _msb(m)),
					_helperCH.modLSB(c, _lsb(m))
				] : [_helperCH.modMSB(c, m), _helperCH.modLSB(c, l)]
			},
			breathF: function(c, x) {
				return _helperGCH.breath(c, MIDI.to14b(x))
			},
			breath: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.breathMSB(c, _msb(m)),
					_helperCH.breathLSB(c, _lsb(m))
				] : [_helperCH.breathMSB(c, m), _helperCH.breathLSB(c, l)]
			},
			footF: function(c, x) {
				return _helperGCH.foot(c, MIDI.to14b(x))
			},
			foot: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.footMSB(c, _msb(m)),
					_helperCH.footLSB(c, _lsb(m))
				] : [_helperCH.footMSB(c, m), _helperCH.footLSB(c, l)]
			},
			portamentoTimeF: function(c, x) {
				return _helperGCH.portamentoTime(c, MIDI.to14b(x))
			},
			portamentoTime: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.portamentoMSB(c, _msb(m)),
					_helperCH.portamentoLSB(c, _lsb(m))
				] : [_helperCH.portamentoMSB(c, m), _helperCH.portamentoLSB(c, l)]
			},
			dataF: function(c, x) {
				return _helperGCH.data(c, MIDI.to14b(x))
			},
			data: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.dataMSB(c, _msb(m)),
					_helperCH.dataLSB(c, _lsb(m))
				] : [_helperCH.dataMSB(c, m), _helperCH.dataLSB(c, l)]
			},
			volumeF: function(c, x) {
				return _helperGCH.volume(c, MIDI.to14b(x))
			},
			volume: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.volumeMSB(c, _msb(m)),
					_helperCH.volumeLSB(c, _lsb(m))
				] : [_helperCH.volumeMSB(c, m), _helperCH.volumeLSB(c, l)]
			},
			balanceF: function(c, x) {
				return _helperGCH.balance(c, MIDI.to14b((x + 1) / 2))
			},
			balance: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.balanceMSB(c, _msb(m)),
					_helperCH.balanceLSB(c, _lsb(m))
				] : [_helperCH.balanceMSB(c, m), _helperCH.balanceLSB(c, l)]
			},
			panF: function(c, x) {
				return _helperGCH.pan(c, MIDI.to14b((x + 1) / 2))
			},
			pan: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.panMSB(c, _msb(m)),
					_helperCH.panLSB(c, _lsb(m))
				] : [_helperCH.panMSB(c, m), _helperCH.panLSB(c, l)]
			},
			expressionF: function(c, x) {
				return _helperGCH.expression(c, MIDI.to14b(x))
			},
			expression: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.expressionMSB(c, _msb(m)),
					_helperCH.expressionLSB(c, _lsb(m))
				] : [_helperCH.expressionMSB(c, m), _helperCH.expressionLSB(c, l)]
			},
			nrpn: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.nrpnMSB(c, _msb(m)),
					_helperCH.nrpnLSB(c, _lsb(m))
				] : [_helperCH.nrpnMSB(c, m), _helperCH.nrpnLSB(c, l)]
			},
			rpn: function(c, m, l) {
				return typeof l == 'undefined' ? [_helperCH.rpnMSB(c, _msb(m)),
					_helperCH.rpnLSB(c, _lsb(m))
				] : [_helperCH.rpnMSB(c, m), _helperCH.rpnLSB(c, l)]
			},
			rpnPitchBendRange: function(c, m, l) {
				return _helperGCH.rpn(c, 0, 0).concat(_helperGCH.data(c, m, l))
			},
			rpnPitchBendRangeF: function(c, x) {
				return _helperGCH.rpnPitchBendRange(c, _7b(x - x % 1), Math.floor((x % 1) *
					100))
			},
			rpnFineTuning: function(c, m, l) {
				return _helperGCH.rpn(c, 0, 1).concat(_helperGCH.data(c, m, l))
			},
			rpnFineTuningF: function(c, x) {
				return _helperGCH.rpn(c, 0, 1).concat(_helperGCH.dataF(c, (x % 1 + 1) /
					2))
			},
			rpnCoarseTuning: function(c, m) {
				return _helperGCH.rpn(c, 0, 2).concat([_helperCH.dataMSB(c, m)])
			},
			rpnCoarseTuningF: function(c, x) {
				return _helperGCH.rpn(c, 0, 2).concat([_helperCH.dataMSB(c, 0x40 + (x -
					x % 1))])
			},
			rpnTuning: function(c, n, m, l) {
				return _helperGCH.rpnCoarseTuning(c, n).concat(_helperGCH.rpnFineTuning(
					c, m, l))
			},
			rpnTuningF: function(c, x) {
				return _helperGCH.rpnCoarseTuningF(c, x).concat(_helperGCH.rpnFineTuningF(
					c, x))
			},
			rpnTuningA: function(c, a) {
				return _helperGCH.rpnTuningF(c, MIDI.shift(a))
			},
			rpnSelectTuningProgram: function(c, n) {
				return _helperGCH.rpn(c, 0, 3).concat([_helperCH.dataMSB(c, n)])
			},
			rpnSelectTuningBank: function(c, n) {
				return _helperGCH.rpn(c, 0, 4).concat([_helperCH.dataMSB(c, n)])
			},
			rpnSelectTuning: function(c, n, k) {
				return typeof k == 'undefined' ? _helperGCH.rpnSelectTuningProgram(c, n) :
					_helperGCH.rpnSelectTuningBank(c, n).concat(_helperGCH.rpnSelectTuningProgram(
						c, k))
			},
			rpnModulationDepthRange: function(c, m, l) {
				return _helperGCH.rpn(c, 0, 5).concat(_helperGCH.data(c, m, l))
			},
			rpnModulationDepthRangeF: function(c, x) {
				return _helperGCH.rpnModulationDepthRange(c, _7b(x - x % 1), Math.floor(
					(x % 1) * 128))
			},
			rpnNull: function(c) {
				return _helperGCH.rpn(c, 0x7f, 0x7f)
			},
			mode1: function(c) {
				return [_helperCH.omni(c, !0), _helperCH.poly(c)]
			},
			mode2: function(c) {
				return [_helperCH.omni(c, !0), _helperCH.mono(c)]
			},
			mode3: function(c) {
				return [_helperCH.omni(c, !1), _helperCH.poly(c)]
			},
			mode4: function(c) {
				return [_helperCH.omni(c, !1), _helperCH.mono(c)]
			}
		};
		_helperGCH.rpnTranspose = _helperGCH.rpnCoarseTuningF;
		var _helperSXX = {
			sxMasterTuning: function(n, m, l) {
				return [_helperSX.sxMasterCoarseTuning.call(this, n), _helperSX.sxMasterFineTuning
					.call(this, m, l)
				]
			},
			sxMasterTuningF: function(x) {
				return [_helperSX.sxMasterCoarseTuningF.call(this, x), _helperSX.sxMasterFineTuningF
					.call(this, x)
				]
			},
			gsMasterTuningF: function(x) {
				return [_helperSX.gsMasterCoarseTuningF.call(this, x), _helperSX.gsMasterFineTuningF
					.call(this, x)
				]
			},
			xgMasterTuningF: function(x) {
				return [_helperSX.xgMasterCoarseTuningF.call(this, x), _helperSX.xgMasterFineTuningF
					.call(this, x)
				]
			},
			sxMasterTuningA: function(a) {
				return _helperSXX.sxMasterTuningF.call(this, MIDI.shift(a))
			},
			gsMasterTuningA: function(a) {
				return _helperSXX.gsMasterTuningF.call(this, MIDI.shift(a))
			},
			xgMasterTuningA: function(a) {
				return _helperSXX.xgMasterTuningF.call(this, MIDI.shift(a))
			},
			gsScaleTuning: function(c, a) {
				var out = [];
				if (a.length != 12) throw RangeError('Wrong input size: ' + a.length);
				for (var i = 0; i < 12; i++) out.push(_helperSX.gsOctaveTuning.call(this,
					c, i, a[i]));
				return out
			},
			gsScaleTuningF: function(c, a) {
				var out = [];
				if (a.length != 12) throw RangeError('Wrong input size: ' + a.length);
				for (var i = 0; i < 12; i++) out.push(_helperSX.gsOctaveTuningF.call(
					this, c, i, a[i]));
				return out
			},
			xgScaleTuning: function(c, a) {
				var out = [];
				if (a.length != 12) throw RangeError('Wrong input size: ' + a.length);
				for (var i = 0; i < 12; i++) out.push(_helperSX.xgOctaveTuning.call(this,
					c, i, a[i]));
				return out
			},
			xgScaleTuningF: function(c, a) {
				var out = [];
				if (a.length != 12) throw RangeError('Wrong input size: ' + a.length);
				for (var i = 0; i < 12; i++) out.push(_helperSX.xgOctaveTuningF.call(
					this, c, i, a[i]));
				return out
			}
		};

		function _smf(ff, dd) {
			var midi = new MIDI();
			midi.ff = _8b(ff);
			midi.dd = typeof dd == 'undefined' ? '' : _8bs(dd);
			return midi
		}
		var _helperSMF = {
			smf: function(arg) {
				if (arg instanceof MIDI) return new MIDI(arg);
				var arr = arg instanceof Array ? arg : arguments;
				var ff = _8b(arr[0]);
				var dd = '';
				if (arr.length == 2) dd = _2s(arr[1]);
				else if (arr.length > 2) dd = _2s(Array.prototype.slice.call(arr, 1));
				return _smf(ff, dd)
			},
			smfSeqNumber: function(dd) {
				if (dd == parseInt(dd)) {
					if (dd < 0 || dd > 0xffff) throw RangeError(
						'Sequence number out of range: ' + dd);
					dd = String.fromCharCode(dd >> 8) + String.fromCharCode(dd & 0xff)
				} else {
					dd = '' + dd;
					if (dd.length == 0) dd = '\x00\x00';
					else if (dd.length == 1) dd = '\x00' + dd;
					else if (dd.length > 2) throw RangeError('Sequence number out of range' +
						_smftxt(dd));
				}
				return _smf(0, dd)
			},
			smfText: function(dd) {
				return _smf(1, JZZ.lib.toUTF8(dd))
			},
			smfCopyright: function(dd) {
				return _smf(2, JZZ.lib.toUTF8(dd))
			},
			smfSeqName: function(dd) {
				return _smf(3, JZZ.lib.toUTF8(dd))
			},
			smfInstrName: function(dd) {
				return _smf(4, JZZ.lib.toUTF8(dd))
			},
			smfLyric: function(dd) {
				return _smf(5, JZZ.lib.toUTF8(dd))
			},
			smfMarker: function(dd) {
				return _smf(6, JZZ.lib.toUTF8(dd))
			},
			smfCuePoint: function(dd) {
				return _smf(7, JZZ.lib.toUTF8(dd))
			},
			smfProgName: function(dd) {
				return _smf(8, JZZ.lib.toUTF8(dd))
			},
			smfDevName: function(dd) {
				return _smf(9, JZZ.lib.toUTF8(dd))
			},
			smfChannelPrefix: function(dd) {
				if (dd == parseInt(dd)) {
					_validateChannel(dd);
					dd = String.fromCharCode(dd)
				} else {
					dd = '' + dd;
					if (dd.length == 0) dd = '\x00';
					else if (dd.length > 1 || dd.charCodeAt(0) > 15) throw RangeError(
						'Channel number out of range' + _smftxt(dd));
				}
				return _smf(32, dd)
			},
			smfMidiPort: function(dd) {
				if (dd == parseInt(dd)) {
					if (dd < 0 || dd > 127) throw RangeError('Port number out of range: ' +
						dd);
					dd = String.fromCharCode(dd)
				} else {
					dd = '' + dd;
					if (dd.length == 0) dd = '\x00';
					else if (dd.length > 1 || dd.charCodeAt(0) > 127) throw RangeError(
						'Port number out of range' + _smftxt(dd));
				}
				return _smf(33, dd)
			},
			smfEndOfTrack: function(dd) {
				if (_2s(dd) != '') throw RangeError('Unexpected data' + _smftxt(_2s(dd)));
				return _smf(47)
			},
			smfTempo: function(dd) {
				if (('' + dd).length == 3) return _smf(81, dd);
				if (dd == parseInt(dd) && dd > 0 && dd <= 0xffffff) {
					return _smf(81, String.fromCharCode(dd >> 16) + String.fromCharCode((dd >>
						8) & 0xff) + String.fromCharCode(dd & 0xff))
				}
				throw RangeError('Out of range' + _smftxt(_2s(dd)))
			},
			smfBPM: function(bpm) {
				return _helperSMF.smfTempo(Math.round(60000000.0 / bpm))
			},
			smfSMPTE: function(dd) {
				if (dd instanceof SMPTE) return _smf(84, String.fromCharCode(dd.hour) +
					String.fromCharCode(dd.minute) + String.fromCharCode(dd.second) +
					String.fromCharCode(dd.frame) + String.fromCharCode((dd.quarter % 4) *
						25));
				var s = '' + dd;
				if (s.length == 5) {
					return _smf(84, dd)
				}
				var arr = dd instanceof Array ? dd : Array.prototype.slice.call(
					arguments);
				arr.splice(0, 0, 30);
				return _helperSMF.smfSMPTE(new SMPTE(arr))
			},
			smfTimeSignature: function(a, b, c, d) {
				var nn, dd, cc, bb;
				var m = ('' + a).match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
				if (m) {
					nn = parseInt(m[1]);
					dd = parseInt(m[2]);
					if (nn > 0 && nn < 0x100 && dd > 0 && !(dd & (dd - 1))) {
						cc = dd;
						dd = 0;
						for (cc >>= 1; cc; cc >>= 1) dd++;
						cc = b == parseInt(b) ? b : 24;
						bb = c == parseInt(c) ? c : 8;
						return _smf(88, String.fromCharCode(nn) + String.fromCharCode(dd) +
							String.fromCharCode(cc) + String.fromCharCode(bb))
					} else if (('' + a).length == 4) return _smf(88, a);
				} else if (a == parseInt(a) && b == parseInt(b)) {
					if (a > 0 && a < 0x100 && b > 0 && !(b & (b - 1))) {
						nn = a;
						dd = 0;
						cc = b;
						for (cc >>= 1; cc; cc >>= 1) dd++;
						cc = c == parseInt(c) ? c : 24;
						bb = d == parseInt(d) ? d : 8;
						return _smf(88, String.fromCharCode(nn) + String.fromCharCode(dd) +
							String.fromCharCode(cc) + String.fromCharCode(bb))
					} else if (('' + a).length == 4) return _smf(88, a);
					a = a + '/' + b
				} else if (('' + a).length == 4) return _smf(88, a);
				throw RangeError('Wrong time signature' + _smftxt(_2s('' + a)))
			},
			smfKeySignature: function(dd) {
				dd = '' + dd;
				var m = dd.match(
					/^\s*([A-H][b#]?)\s*(|maj|major|dur|m|min|minor|moll)\s*$/i);
				if (m) {
					var sf = {
						CB: 0,
						GB: 1,
						DB: 2,
						AB: 3,
						EB: 4,
						BB: 5,
						F: 6,
						C: 7,
						G: 8,
						D: 9,
						A: 10,
						E: 11,
						B: 12,
						H: 12,
						'F#': 13,
						'C#': 14,
						'G#': 15,
						'D#': 16,
						'A#': 17
					}[m[1].toUpperCase()];
					var mi = {
						'': 0,
						MAJ: 0,
						MAJOR: 0,
						DUR: 0,
						M: 1,
						MIN: 1,
						MINOR: 1,
						MOLL: 1
					}[m[2].toUpperCase()];
					if (typeof sf != 'undefined' && typeof mi != 'undefined') {
						if (mi) sf -= 3;
						sf -= 7;
						if (sf >= -7 && sf < 0) dd = String.fromCharCode(256 + sf) + String.fromCharCode(
							mi);
						else if (sf >= 0 && sf <= 7) dd = String.fromCharCode(sf) + String.fromCharCode(
							mi);
					}
				}
				if (dd.length == 2 && dd.charCodeAt(1) <= 1 && (dd.charCodeAt(0) <= 7 ||
						dd.charCodeAt(0) <= 255 && dd.charCodeAt(0) >= 249)) return _smf(89,
					dd);
				throw RangeError('Incorrect key signature' + _smftxt(dd))
			},
			smfSequencer: function(dd) {
				return _smf(127, _2s(dd))
			}
		};
		var _helpers = {};

		function _copyHelperNC(name, func) {
			MIDI[name] = function() {
				return new MIDI(func.apply(this, arguments))
			};
			_helpers[name] = function() {
				return this.send(func.apply(this, arguments))
			}
		}

		function _copyHelperSMF(name, func) {
			MIDI[name] = function() {
				return func.apply(this, arguments)
			};
			_helpers[name] = function() {
				return this.send(func.apply(this, arguments))
			}
		}

		function _copyHelperGNC(name, func) {
			MIDI[name] = function() {
				var i;
				var g = [];
				var a = func.apply(this, arguments);
				for (i = 0; i < a.length; i++) g.push(new MIDI(a[i]));
				return g
			};
			_helpers[name] = function() {
				var a = func.apply(this, arguments);
				var g = this;
				for (var i = 0; i < a.length; i++) g = g.send(a[i]);
				return g
			}
		}

		function _copyHelperMPE(name, func) {
			MIDI[name] = function() {
				return new MIDI(func.apply(this, typeof this._ch == 'undefined' ?
					arguments : [this._ch].concat(Array.prototype.slice.call(arguments))))
			};
			_helpers[name] = function() {
				if (typeof this._master != 'undefined') {
					var msg = new MIDI(func.apply(this, [this._master].concat(Array.prototype
						.slice.call(arguments))));
					msg._mpe = msg[1];
					return this.send(msg)
				}
				return this.send(func.apply(this, typeof this._ch == 'undefined' ?
					arguments : [this._ch].concat(Array.prototype.slice.call(arguments))))
			}
		}

		function _copyHelperCH(name, func) {
			MIDI[name] = function() {
				return new MIDI(func.apply(this, typeof this._ch == 'undefined' ?
					arguments : [this._ch].concat(Array.prototype.slice.call(arguments))))
			};
			_helpers[name] = function() {
				if (typeof this._master != 'undefined') {
					var chan;
					var args = Array.prototype.slice.call(arguments);
					if (args.length < func.length) args = [this._master].concat(args);
					else {
						chan = _7bn(args[0]);
						args[0] = this._master
					}
					var msg = new MIDI(func.apply(this, args));
					msg._mpe = chan;
					return this.send(msg)
				}
				return this.send(func.apply(this, typeof this._ch == 'undefined' ?
					arguments : [this._ch].concat(Array.prototype.slice.call(arguments))))
			}
		}

		function _copyHelperGCH(name, func) {
			MIDI[name] = function() {
				var i;
				var g = [];
				var a = func.apply(this, typeof this._ch == 'undefined' ? arguments : [
					this._ch
				].concat(Array.prototype.slice.call(arguments)));
				for (i = 0; i < a.length; i++) g.push(new MIDI(a[i]));
				return g
			};
			_helpers[name] = function() {
				var i;
				var a;
				var g;
				if (typeof this._master != 'undefined') {
					var chan;
					var args = Array.prototype.slice.call(arguments);
					if (args.length < func.length) args = [this._master].concat(args);
					else {
						chan = _7bn(args[0]);
						args[0] = this._master
					}
					a = func.apply(this, args);
					g = this;
					for (i = 0; i < a.length; i++) {
						var msg = MIDI(a[i]);
						msg._mpe = chan;
						g = g.send(msg)
					}
					return g
				}
				a = func.apply(this, typeof this._ch == 'undefined' ? arguments : [this._ch]
					.concat(Array.prototype.slice.call(arguments)));
				g = this;
				for (i = 0; i < a.length; i++) g = g.send(a[i]);
				return g
			}
		}
		_for(_helperNC, function(n) {
			_copyHelperNC(n, _helperNC[n])
		});
		_for(_helperSX, function(n) {
			_copyHelperNC(n, _helperSX[n])
		});
		_for(_helperSMF, function(n) {
			_copyHelperSMF(n, _helperSMF[n])
		});
		_for(_helperSXX, function(n) {
			_copyHelperGNC(n, _helperSXX[n])
		});
		_for(_helperMPE, function(n) {
			_copyHelperMPE(n, _helperMPE[n])
		});
		_for(_helperCH, function(n) {
			_copyHelperCH(n, _helperCH[n])
		});
		_for(_helperGCH, function(n) {
			_copyHelperGCH(n, _helperGCH[n])
		});

		function _copyMidiHelpers(M) {
			_for(_helpers, function(n) {
				M.prototype[n] = _helpers[n]
			})
		}
		_copyMidiHelpers(_M);
		var _channelMap = {
			a: 10,
			b: 11,
			c: 12,
			d: 13,
			e: 14,
			f: 15,
			A: 10,
			B: 11,
			C: 12,
			D: 13,
			E: 14,
			F: 15
		};
		for (k = 0; k < 16; k++) _channelMap[k] = k;
		MIDI.prototype.getChannel = function() {
			if (this.ff == 0x20 && this.dd.length == 1 && this.dd.charCodeAt(0) < 16)
				return this.dd.charCodeAt(0);
			var c = this[0];
			if (typeof c == 'undefined' || c < 0x80 || c > 0xef) return;
			return c & 15
		};
		MIDI.prototype.setChannel = function(x) {
			x = _channelMap[x];
			if (typeof x == 'undefined') return this;
			if (this.ff == 0x20) this.dd = String.fromCharCode(x);
			else {
				var c = this[0];
				if (typeof c != 'undefined' && c >= 0x80 && c <= 0xef) this[0] = (c &
					0xf0) | x
			}
			return this
		};
		MIDI.prototype.getNote = function() {
			var c = this[0];
			if (typeof c == 'undefined' || c < 0x80 || c > 0xaf) return;
			return this[1]
		};
		MIDI.prototype.setNote = function(x) {
			var c = this[0];
			if (typeof c == 'undefined' || c < 0x80 || c > 0xaf) return this;
			x = MIDI.noteValue(x);
			if (typeof x != 'undefined') this[1] = x;
			return this
		};
		MIDI.prototype.getVelocity = function() {
			var c = this[0];
			if (typeof c == 'undefined' || c < 0x80 || c > 0x9f) return;
			return this[2]
		};
		MIDI.prototype.setVelocity = function(x) {
			var c = this[0];
			if (typeof c == 'undefined' || c < 0x80 || c > 0x9f) return this;
			x = parseInt(x);
			if (x >= 0 && x < 128) this[2] = x;
			return this
		};
		MIDI.prototype.getSysExId = function() {
			if (this[0] == 0xf0) return this[2]
		};
		MIDI.prototype.setSysExId = function(x) {
			if (this[0] == 0xf0 && this.length > 2) {
				x = parseInt(x);
				if (x >= 0 && x < 128) this[2] = x
			}
			return this
		};
		MIDI.prototype.getData = function() {
			if (typeof this.dd != 'undefined') return this.dd.toString();
		};
		MIDI.prototype.setData = function(dd) {
			this.dd = _2s(dd);
			return this
		};

		function _is_yamaha_smf(ff, dd) {
			return ff == 0x7f && dd && dd.charCodeAt(0) == 0x43 && dd.charCodeAt(1) ==
				0x7b
		}

		function _is_yamaha_chord(ff, dd) {
			return _is_yamaha_smf(ff, dd) && dd.charCodeAt(2) == 1
		}

		function _yamaha_chord(a, b) {
			if (a >= 0 && a <= 0x7f && b >= 0 && b <= 0x7f) {
				var c = a & 0xf;
				var d = a >> 4;
				if (c > 0 && c < 8 && d < 7) c = ['C', 'D', 'E', 'F', 'G', 'A', 'B'][c - 1] + [
					'bbb', 'bb', 'b', '', '#', '##', '###'
				][d];
				else return '-';
				if (b > 34) return c + '?';
				else return c + ['', '6', 'Maj7', 'Maj7(#11)', '(9)', 'Maj7(9)', '6(9)',
					'aug', 'm', 'm6', 'm7', 'm7b5', 'm(9)', 'm7(9)', 'm7(11)', 'm+7',
					'm+7(9)', 'dim', 'dim7', '7', '7sus4', '7b5', '7(9)', '7(#11)', '7(13)',
					'7(b9)', '7(b13)', '7(#9)', 'Maj7aug', '7aug', '1+8', '1+5', 'sus4',
					'1+2+5', 'cc'
				][b]
			}
			return '-'
		}
		MIDI.prototype.getText = function() {
			if (typeof this.dd != 'undefined') {
				if (_is_yamaha_chord(this.ff, this.dd)) return _yamaha_chord(this.dd.charCodeAt(
					3), this.dd.charCodeAt(4));
				else return JZZ.lib.fromUTF8(this.dd)
			}
			if (this.isMidiSoft()) {
				var s = [];
				for (var i = 6; i < this.length - 1; i++) s.push(String.fromCharCode(this[
					i]));
				return s.join('')
			}
		};
		MIDI.prototype.setText = function(dd) {
			this.dd = JZZ.lib.toUTF8(dd);
			return this
		};
		MIDI.prototype.getTempo = function() {
			if (this.ff == 0x51 && this.dd) {
				return this.dd.charCodeAt(0) * 65536 + this.dd.charCodeAt(1) * 256 + this
					.dd.charCodeAt(2)
			}
		};
		MIDI.prototype.getBPM = function() {
			var ms = this.getTempo();
			if (ms) return 60000000 / ms
		};
		MIDI.prototype.getTimeSignature = function() {
			if (this.ff == 0x58 && typeof this.dd != 'undefined') {
				return [this.dd.charCodeAt(0), 1 << this.dd.charCodeAt(1)]
			}
		};
		MIDI.prototype.getTimeSignature4 = function() {
			if (this.ff == 0x58 && typeof this.dd != 'undefined') {
				var a = [this.dd.charCodeAt(0), 1 << this.dd.charCodeAt(1)];
				if (this.dd.length == 4) a.push(this.dd.charCodeAt(2), this.dd.charCodeAt(
					3));
				return a
			}
		};
		MIDI.prototype.getKeySignature = function() {
			if (this.ff == 0x59 && this.dd) {
				var sf = this.dd.charCodeAt(0);
				var mi = this.dd.charCodeAt(1);
				if (sf & 0x80) sf = sf - 0x100;
				if (sf >= -7 && sf <= 7 && mi >= 0 && mi <= 1) {
					return [sf, ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A',
						'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'
					][mi ? sf + 10 : sf + 7], !!mi]
				}
			}
		};
		MIDI.prototype.isNoteOn = function() {
			var c = this[0];
			if (typeof c == 'undefined' || c < 0x90 || c > 0x9f) return !1;
			return this[2] > 0 ? !0 : !1
		};
		MIDI.prototype.isNoteOff = function() {
			var c = this[0];
			if (typeof c == 'undefined' || c < 0x80 || c > 0x9f) return !1;
			if (c < 0x90) return !0;
			return this[2] == 0
		};
		MIDI.prototype.isSysEx = function() {
			return this[0] == 0xf0
		};
		MIDI.prototype.isFullSysEx = function() {
			return this[0] == 0xf0 && this[this.length - 1] == 0xf7
		};
		MIDI.prototype.isMidiSoft = function() {
			return this.isFullSysEx() && this[1] == 0 && this[2] == 0x20 && this[3] ==
				0x24 && this[4] == 0
		};
		MIDI.prototype.isSMF = function() {
			return this.ff >= 0 && this.ff <= 0x7f
		};
		MIDI.prototype.isEOT = function() {
			return this.ff == 0x2f
		};
		MIDI.prototype.isText = function() {
			return this.ff == 1
		};
		MIDI.prototype.isCopyright = function() {
			return this.ff == 2
		};
		MIDI.prototype.isSeqName = function() {
			return this.ff == 3
		};
		MIDI.prototype.isInstrName = function() {
			return this.ff == 4
		};
		MIDI.prototype.isLyric = function() {
			return this.ff == 5
		};
		MIDI.prototype.isMarker = function() {
			return this.ff == 6
		};
		MIDI.prototype.isCuePoint = function() {
			return this.ff == 7
		};
		MIDI.prototype.isProgName = function() {
			return this.ff == 8
		};
		MIDI.prototype.isDevName = function() {
			return this.ff == 9
		};
		MIDI.prototype.isTempo = function() {
			return this.ff == 0x51
		};
		MIDI.prototype.isTimeSignature = function() {
			return this.ff == 0x58
		};
		MIDI.prototype.isKeySignature = function() {
			return this.ff == 0x59
		};
		MIDI.prototype.isGmReset = function() {
			return this.match([0xf0, 0x7e, [0, 0], 0x09, [0, 0], 0xf7])
		};
		MIDI.prototype.isGsReset = function() {
			return this.match([0xf0, 0x41, [0, 0], 0x42, 0x12, 0x40, 0, 0x7f, 0, 0x41,
				0xf7
			])
		};
		MIDI.prototype.isXgReset = function() {
			return this.match([0xf0, 0x43, [0x10, 0xf0], 0x4c, 0, 0, 0x7e, 0, 0xf7])
		};
		MIDI.prototype.match = function(a) {
			var i, m;
			for (i = 0; i < a.length; i++) {
				m = a[i][1];
				if (typeof m == 'undefined') {
					if (this[i] != a[i]) return !1
				} else {
					if ((this[i] & m) != (a[i][0] & m)) return !1
				}
			}
			return !0
		};

		function _s2a(x) {
			var a = [];
			for (var i = 0; i < x.length; i++) {
				a[i] = x.charCodeAt(i)
			}
			return a
		}

		function _a2s(x) {
			var a = '';
			for (var i = 0; i < x.length; i++) {
				a += String.fromCharCode(x[i])
			}
			return a
		}

		function _2s(x) {
			return x instanceof Array ? _a2s(x) : typeof x == 'undefined' ? '' : '' + x
		}

		function _s2n(x) {
			var n = 0;
			for (var i = 0; i < x.length; i++) n = (n << 8) + x.charCodeAt(i);
			return n
		}

		function __hex(x) {
			return (x < 16 ? '0' : '') + x.toString(16)
		}

		function _hex(x) {
			var a = [];
			for (var i = 0; i < x.length; i++) a.push(__hex(x[i]));
			return a.join(' ')
		}

		function _hexx(x) {
			var a = [];
			for (var i = 0; i < x.length; i++) {
				if (i && i % 4 == 0) a.push(' ');
				a.push(__hex(x[i]))
			}
			return a.join('')
		}

		function _toLine(s) {
			var out = '';
			for (var i = 0; i < s.length; i++) {
				if (s[i] == '\n') out += '\\n';
				else if (s[i] == '\r') out += '\\r';
				else if (s[i] == '\t') out += '\\t';
				else if (s.charCodeAt(i) < 32) out += '\\x' + __hex(s.charCodeAt(i));
				else out += s[i]
			}
			return out
		}

		function _smfhex(dd) {
			return dd.length ? ': ' + _hex(_s2a(dd)) : ''
		}

		function _smftxt(dd) {
			return dd.length ? ': ' + _toLine(JZZ.lib.fromUTF8(dd)) : ''
		}
		MIDI.prototype.label = function(s) {
			this.lbl = this.lbl ? this.lbl + ', ' + s : s;
			return this
		};
		MIDI.prototype.toString = function() {
			return this.lbl ? this._str() + ' (' + this.lbl + ')' : this._str()
		};
		MIDI.prototype._str = function() {
			var s, t;
			if (!this.length) {
				if (typeof this.ff == 'undefined') return 'empty';
				s = 'ff' + __hex(this.ff)
			} else s = _hex(this);
			t = this._string();
			return t ? s + ' -- ' + t : s
		};
		MIDI.prototype._string = function() {
			var s = '';
			var ss;
			if (!this.length) {
				if (this.ff == 0) s += 'Sequence Number: ' + _s2n(this.dd);
				else if (this.ff > 0 && this.ff < 10) s += ['', 'Text', 'Copyright',
					'Sequence Name', 'Instrument Name', 'Lyric', 'Marker', 'Cue Point',
					'Program Name', 'Device Name'
				][this.ff] + _smftxt(this.dd);
				else if (this.ff == 32) s += 'Channel Prefix' + _smfhex(this.dd);
				else if (this.ff == 33) s += 'MIDI Port' + _smfhex(this.dd);
				else if (this.ff == 47) s += 'End of Track' + _smfhex(this.dd);
				else if (this.ff == 81) {
					var bpm = Math.round(this.getBPM() * 100) / 100;
					s += 'Tempo: ' + bpm + ' bpm'
				} else if (this.ff == 84) s += 'SMPTE Offset: ' + _smptetxt(_s2a(this.dd));
				else if (this.ff == 88) {
					var d = 1 << this.dd.charCodeAt(1);
					s += 'Time Signature: ' + this.dd.charCodeAt(0) + '/' + d;
					s += ' ' + this.dd.charCodeAt(2) + ' ' + this.dd.charCodeAt(3)
				} else if (this.ff == 89) {
					s += 'Key Signature: ';
					var ks = this.getKeySignature();
					if (ks) {
						s += ks[1];
						if (ks[2]) s += ' min'
					} else s += 'invalid'
				} else if (this.ff == 127) {
					if (this.dd.charCodeAt(0) == 0x43) {
						if (this.dd.charCodeAt(1) == 0x7b) {
							s += '[XF:' + __hex(this.dd.charCodeAt(2)) + ']';
							ss = {
								0: 'Version',
								1: 'Chord',
								2: 'Rehearsal Mark',
								3: 'Phrase Mark',
								4: 'Max Phrase Mark',
								5: 'Fingering Number',
								12: 'Guide Track Flag',
								16: 'Guitar Info',
								18: 'Chord Voicing',
								127: 'XG Song Data Number'
							}[this.dd.charCodeAt(2)];
							s += ss ? ' ' + ss : '';
							s += ': ';
							if (this.dd.charCodeAt(2) == 0) {
								return s + this.dd.substring(3, 7) + ' ' + _hex(_s2a(this.dd.substring(
									7)))
							}
							if (this.dd.charCodeAt(2) == 1) {
								return s + this.getText()
							}
							return s + _hex(_s2a(this.dd.substring(3)))
						}
					}
					s += 'Sequencer Specific' + _smfhex(this.dd)
				} else s += 'SMF' + _smfhex(this.dd);
				return s
			}
			ss = {
				241: 'MIDI Time Code',
				242: 'Song Position',
				243: 'Song Select',
				244: 'Undefined',
				245: 'Undefined',
				246: 'Tune request',
				248: 'Timing clock',
				249: 'Undefined',
				250: 'Start',
				251: 'Continue',
				252: 'Stop',
				253: 'Undefined',
				254: 'Active Sensing',
				255: 'Reset'
			}[this[0]];
			if (ss) return ss;
			if (this.isMidiSoft()) {
				ss = _toLine(this.getText());
				if (ss) ss = ' ' + ss;
				return '[K:' + __hex(this[5]) + ']' + ss
			}
			var c = this[0] >> 4;
			ss = {
				8: 'Note Off',
				10: 'Aftertouch',
				12: 'Program Change',
				13: 'Channel Aftertouch',
				14: 'Pitch Wheel'
			}[c];
			if (ss) return ss;
			if (c == 9) return this[2] ? 'Note On' : 'Note Off';
			if (c != 11) return s;
			ss = {
				0: 'Bank Select MSB',
				1: 'Modulation Wheel MSB',
				2: 'Breath Controller MSB',
				4: 'Foot Controller MSB',
				5: 'Portamento Time MSB',
				6: 'Data Entry MSB',
				7: 'Channel Volume MSB',
				8: 'Balance MSB',
				10: 'Pan MSB',
				11: 'Expression Controller MSB',
				12: 'Effect Control 1 MSB',
				13: 'Effect Control 2 MSB',
				16: 'General Purpose Controller 1 MSB',
				17: 'General Purpose Controller 2 MSB',
				18: 'General Purpose Controller 3 MSB',
				19: 'General Purpose Controller 4 MSB',
				31: 'Karaoke',
				32: 'Bank Select LSB',
				33: 'Modulation Wheel LSB',
				34: 'Breath Controller LSB',
				36: 'Foot Controller LSB',
				37: 'Portamento Time LSB',
				38: 'Data Entry LSB',
				39: 'Channel Volume LSB',
				40: 'Balance LSB',
				42: 'Pan LSB',
				43: 'Expression Controller LSB',
				44: 'Effect control 1 LSB',
				45: 'Effect control 2 LSB',
				48: 'General Purpose Controller 1 LSB',
				49: 'General Purpose Controller 2 LSB',
				50: 'General Purpose Controller 3 LSB',
				51: 'General Purpose Controller 4 LSB',
				64: 'Damper Pedal',
				65: 'Portamento',
				66: 'Sostenuto',
				67: 'Soft Pedal',
				68: 'Legato',
				69: 'Hold 2',
				70: 'Sound Variation',
				71: 'Filter Resonance',
				72: 'Release Time',
				73: 'Attack Time',
				74: 'Brightness',
				75: 'Decay Time',
				76: 'Vibrato Rate',
				77: 'Vibrato Depth',
				78: 'Vibrato Delay',
				79: 'Sound Controller 10',
				80: 'General Purpose Controller 5',
				81: 'General Purpose Controller 6',
				82: 'General Purpose Controller 7',
				83: 'General Purpose Controller 8',
				84: 'Portamento Control',
				88: 'High Resolution Velocity Prefix',
				91: 'Effects 1 Depth',
				92: 'Effects 2 Depth',
				93: 'Effects 3 Depth',
				94: 'Effects 4 Depth',
				95: 'Effects 5 Depth',
				96: 'Data Increment',
				97: 'Data Decrement',
				98: 'Non-Registered Parameter Number LSB',
				99: 'Non-Registered Parameter Number MSB',
				100: 'Registered Parameter Number LSB',
				101: 'Registered Parameter Number MSB',
				120: 'All Sound Off',
				121: 'Reset All Controllers',
				122: 'Local Control On/Off',
				123: 'All Notes Off',
				124: 'Omni Mode Off',
				125: 'Omni Mode On',
				126: 'Mono Mode On',
				127: 'Poly Mode On'
			}[this[1]];
			if (this[1] >= 64 && this[1] <= 69) ss += this[2] < 64 ? ' Off' : ' On';
			if (!ss) ss = 'Undefined';
			return ss
		};
		MIDI.prototype._stamp = function(obj) {
			this._from.push(obj._orig ? obj._orig : obj);
			return this
		};
		MIDI.prototype._unstamp = function(obj) {
			if (typeof obj == 'undefined') this._from = [];
			else {
				if (obj._orig) obj = obj._orig;
				var i = this._from.indexOf(obj);
				if (i > -1) this._from.splice(i, 1);
			}
			return this
		};
		MIDI.prototype._stamped = function(obj) {
			if (obj._orig) obj = obj._orig;
			for (var i = 0; i < this._from.length; i++)
				if (this._from[i] == obj) return !0;
			return !1
		};
		JZZ.MIDI = MIDI;
		_J.prototype.MIDI = MIDI;

		function _clear_ctxt(gr) {
			if (typeof gr == 'undefined') this._cc = {};
			else this._cc[gr] = {}
		}

		function _rpn_txt(msb, lsb) {
			var a = typeof msb == 'undefined' ? '??' : __hex(msb);
			var b = typeof lsb == 'undefined' ? '??' : __hex(lsb);
			var c = {
				'0000': 'Pitch Bend Sensitivity',
				'0001': 'Channel Fine Tuning',
				'0002': 'Channel Coarse Tuning',
				'0003': 'Select Tuning Program',
				'0004': 'Select Tuning Bank',
				'0005': 'Vibrato Depth Range',
				'7f7f': 'NONE'
			}[a + '' + b];
			return 'RPN ' + a + ' ' + b + (c ? ': ' + c : '')
		}

		function _nrpn_txt(msb, lsb) {
			var a = typeof msb == 'undefined' ? '??' : __hex(msb);
			var b = typeof lsb == 'undefined' ? '??' : __hex(lsb);
			return 'NRPN ' + a + ' ' + b
		}

		function _m2_str(a) {
			var i;
			var s = '';
			for (i = 0; i < a.length; i++) {
				if (!a[i]) break;
				s += String.fromCharCode(a[i])
			}
			return JZZ.lib.fromUTF8(s)
		}

		function _read_ctxt(msg) {
			var mmm, kk, tt, st, n, a, s;
			var gr = 'x';
			var ch = 'x';
			if (msg.isMidi2) {
				tt = msg[0] >> 4;
				gr = (msg[0] & 15).toString(16);
				kk = gr;
				if (!this._cc[kk]) this._cc[kk] = {};
				if (tt == 2) {
					mmm = new MIDI(msg.slice(1))
				} else if (tt == 3) {
					st = msg[1] >> 4;
					n = msg[1] & 15;
					a = msg.slice(2, 2 + n);
					if (st == 0) {
						mmm = new MIDI([0xf0].concat(a, [0xf7]));
						this._cc[kk].sx = undefined
					}
					if (st == 1) {
						this._cc[kk].sx = a
					}
					if (st == 2) {
						if (this._cc[kk].sx) this._cc[kk].sx = this._cc[kk].sx.concat(a);
					}
					if (st == 3) {
						if (this._cc[kk].sx) {
							a = this._cc[kk].sx.concat(a);
							mmm = new MIDI([0xf0].concat(a, [0xf7]));
							this._cc[kk].sx = undefined
						}
					}
				} else if (tt == 4) {
					st = msg[1] >> 4;
					ch = (msg[1] & 15).toString(16);
					kk = gr + ch;
					if (!this._cc[kk]) this._cc[kk] = {};
					if (st == 12) {
						if (msg[3] & 1) {
							this._cc[kk].bm = msg[6];
							this._cc[kk].bl = msg[7]
						}
						msg._bm = this._cc[kk].bm;
						msg._bl = this._cc[kk].bl;
						if (JZZ.MIDI.programName) msg.label(JZZ.MIDI.programName(msg[4], msg._bm,
							msg._bl));
					}
				} else if (tt == 13) {
					st = msg[1] >> 6;
					if (!(msg[1] & 0x30)) ch = (msg[1] & 15).toString(16);
					kk = gr + ch;
					if (!this._cc[kk]) this._cc[kk] = {};
					a = msg.slice(4);
					if (st == 0) {
						msg.label(_m2_str(a));
						this._cc[kk].tx = undefined
					}
					if (st == 1) {
						this._cc[kk].tx = a
					}
					if (st == 2) {
						if (this._cc[kk].tx) this._cc[kk].tx = this._cc[kk].tx.concat(a);
					}
					if (st == 3) {
						if (this._cc[kk].tx) {
							a = this._cc[kk].tx.concat(a);
							msg.label(_m2_str(a));
							this._cc[kk].tx = undefined
						}
					}
				}
			} else mmm = msg;
			if (!mmm || !mmm.length || mmm[0] < 0x80) return msg;
			if (mmm[0] == 0xff) {
				this._clear();
				return msg
			}
			st = mmm[0] >> 4;
			ch = (mmm[0] & 15).toString(16);
			kk = st == 15 ? gr : gr + ch;
			if (!this._cc[kk]) this._cc[kk] = {};
			if (st == 12) {
				mmm._bm = this._cc[kk].bm;
				mmm._bl = this._cc[kk].bl;
				if (JZZ.MIDI.programName) msg.label(JZZ.MIDI.programName(mmm[1], mmm._bm,
					mmm._bl));
			} else if (st == 11) {
				switch (mmm[1]) {
					case 0:
						this._cc[kk].bm = mmm[2];
						break;
					case 32:
						this._cc[kk].bl = mmm[2];
						break;
					case 98:
						this._cc[kk].nl = mmm[2];
						this._cc[kk].rn = 'n';
						break;
					case 99:
						this._cc[kk].nm = mmm[2];
						this._cc[kk].rn = 'n';
						break;
					case 100:
						this._cc[kk].rl = mmm[2];
						this._cc[kk].rn = 'r';
						break;
					case 101:
						this._cc[kk].rm = mmm[2];
						this._cc[kk].rn = 'r';
						break;
					case 6:
					case 38:
					case 96:
					case 97:
						if (this._cc[kk].rn == 'r') {
							mmm._rm = this._cc[kk].rm;
							mmm._rl = this._cc[kk].rl;
							msg.label(_rpn_txt(this._cc[kk].rm, this._cc[kk].rl))
						}
						if (this._cc[kk].rn == 'n') {
							mmm._nm = this._cc[kk].rm;
							mmm._nl = this._cc[kk].nl;
							msg.label(_nrpn_txt(this._cc[kk].nm, this._cc[kk].nl))
						}
						break
				}
			} else if (mmm.isFullSysEx()) {
				if (mmm[1] == 0x7f) {
					if (mmm[3] == 4) {
						s = {
							1: 'Master Volume',
							2: 'Master Balance',
							3: 'Master Fine Tuning',
							4: 'Master Coarse Tuning'
						}[mmm[4]];
						if (s) msg.label(s);
					} else if (mmm[3] == 8) {
						s = {
							2: 'Note Tuning',
							7: 'Note Tuning, Bank',
							8: 'Scale Tuning, 1 byte format',
							9: 'Scale Tuning, 2 byte format'
						}[mmm[4]];
						if (s) msg.label(s);
					}
				} else if (mmm[1] == 0x7e) {
					if (mmm[3] == 6) {
						if (mmm[4] == 1) msg.label('Device ID Request');
						else if (mmm[4] == 2) {
							msg.label('Device ID Response')
						}
					} else if (mmm[3] == 8) {
						s = {
							0: 'Bulk Tuning Dump Request',
							1: 'Bulk Tuning Dump',
							3: 'Bulk Tuning Dump Request, Bank',
							4: 'Bulk Tuning Dump, Bank',
							5: 'Scale Tuning Dump, 1 byte format',
							6: 'Scale Tuning Dump, 2 byte format',
							7: 'Note Tuning, Bank',
							8: 'Scale Tuning, 1 byte format',
							9: 'Scale Tuning, 2 byte format'
						}[mmm[4]];
						if (s) msg.label(s);
					} else if (mmm[3] == 9) {
						if (mmm[4] == 1) {
							msg.label('GM1 System On');
							this._clear(gr);
							this._cc[gr].gm = '1'
						} else if (mmm[4] == 2) {
							msg.label('GM System Off');
							this._clear(gr);
							this._cc[gr].gm = '0'
						} else if (mmm[4] == 3) {
							msg.label('GM2 System On');
							this._clear(gr);
							this._cc[gr].gm = '2'
						}
					}
				} else if (mmm[1] == 0x43) {
					if ((mmm[2] & 0xf0) == 0x10 && mmm[3] == 0x4c) {
						if (mmm[4] == 0 && mmm[5] == 0 && mmm[6] == 0x7e && mmm[7] == 0) {
							msg.label('XG System On');
							this._clear(gr);
							this._cc[gr].gm = 'Y'
						} else if (mmm[4] == 0 && mmm[5] == 0 && mmm[6] == 0) msg.label(
							'XG Master Tuning');
						else if (mmm[4] == 0 && mmm[5] == 0 && mmm[6] == 4) msg.label(
							'XG Master Volume');
						else if (mmm[4] == 0 && mmm[5] == 0 && mmm[6] == 6) msg.label(
							'XG Master Transpose');
						else if (mmm[4] == 8 && mmm[5] < 16 && mmm[6] >= 0x41 && mmm[6] <= 0x4c)
							msg.label('XG Scale Tuning');
						else msg.label('XG Parameter')
					}
				} else if (mmm[1] == 0x41) {
					if (mmm[3] == 0x42 && mmm[4] == 0x12) {
						if (mmm[5] == 0x40) {
							if (mmm[6] == 0) {
								if (mmm[7] == 0x7f && mmm[8] == 0 && mmm[9] == 0x41) {
									msg.label('GS Reset');
									this._clear(gr);
									this._cc[gr].gm = 'R'
								} else if (mmm[7] == 0) msg.label('GS Master Tuning');
								else if (mmm[7] == 4) msg.label('GS Master Volume');
								else if (mmm[7] == 5) msg.label('GS Master Transpose');
								else msg.label('GS Parameter')
							} else if ((mmm[6] & 0xf0) == 0x10 && mmm[7] == 0x15) msg.label(
								'GS Drum Part Change');
							else if ((mmm[6] & 0xf0) == 0x10 && mmm[7] >= 0x40 && mmm[7] <= 0x4b)
								msg.label('GS Scale Tuning');
							else msg.label('GS Parameter')
						}
						if (mmm[5] == 0x41) msg.label('GS Parameter');
					}
				}
			}
			return msg
		}

		function Context() {
			var self = new _M();
			self._clear = _clear_ctxt;
			self._read = _read_ctxt;
			self._receive = function(msg) {
				this._emit(this._read(msg))
			};
			self.gm = function(g) {
				if (typeof g == 'undefined') g = 'x';
				if (this._cc[g]) return this._cc[g].gm || 0;
				return 0
			};
			self._clear();
			self._resume();
			return self
		}
		JZZ.Context = Context;
		_J.prototype.Context = Context;

		function MPE() {
			var self = this instanceof MPE ? this : self = new MPE();
			self.reset();
			if (arguments.length) MPE.prototype.setup.apply(self, arguments);
			return self
		}
		MPE.validate = function(arg) {
			var a = arg instanceof Array ? arg : arguments;
			if (a[0] != parseInt(a[0]) || a[0] < 0 || a[0] > 14) throw RangeError(
				'Bad master channel value: ' + a[0]);
			if (a[1] != parseInt(a[1]) || a[1] < 0 || a[0] + a[1] > 15) throw RangeError(
				'Bad zone size value: ' + a[1]);
		};
		MPE.prototype.reset = function() {
			for (var n = 0; n < 16; n++) this[n] = {
				band: 0,
				master: n
			}
		};
		MPE.prototype.setup = function(m, n) {
			MPE.validate(m, n);
			var k;
			var last = m + n;
			if (this[m].master == m && this[m].band == n) return;
			if (!n && !this[m].band) return;
			if (this[m].band) {
				k = m + this[m].band;
				if (last < k) last = k
			} else if (this[m].master == m - 1) {
				k = m - 1;
				k = k + this[k].band;
				if (last < k) last = k;
				this[m - 1] = {
					band: 0,
					master: m - 1
				}
			} else if (this[m].master != m) {
				k = this[m].master;
				k = k + this[k].band;
				if (last < k) last = k;
				this[this[m].master].band = m - this[m].master - 1
			}
			this[m].master = m;
			this[m].band = n;
			for (k = m + 1; k <= m + n; k++) {
				if (this[k].band && last < k + this[k].band) last = k + this[k].band;
				this[k] = {
					band: 0,
					master: m
				}
			}
			for (; k <= last; k++) this[k] = {
				band: 0,
				master: k
			}
		};
		MPE.prototype.filter = function(msg) {
			var c = msg.getChannel();
			if (!this[c] || !this[this[c].master].band) return msg;
			var m = this[c].master;
			var n = this[m].band;
			var i, j, k;
			if (typeof msg._mpe != 'undefined') {
				k = 256;
				for (i = m + 1; i <= m + n; i++) {
					if (!this[i].notes) {
						if (k > 0) {
							c = i;
							k = 0
						}
					} else {
						if (k > this[i].notes.length) {
							c = i;
							k = this[i].notes.length
						}
						for (j = 0; j < this[i].notes.length; j++) {
							if (this[i].notes[j] == msg._mpe) {
								c = i;
								k = -1;
								break
							}
						}
					}
				}
				msg.setChannel(c);
				msg._mpe = undefined
			}
			if (c == m) return msg;
			if (msg.isNoteOn()) {
				if (!this[c].notes) this[c].notes = [];
				_push(this[c].notes, msg.getNote())
			} else if (msg.isNoteOff()) {
				if (this[c].notes) _pop(this[c].notes, msg.getNote());
			}
			return msg
		};
		JZZ.MPE = MPE;

		function UMP(arg) {
			var self = this instanceof UMP ? this : self = new UMP();
			var i;
			if (arg instanceof UMP) {
				self._from = arg._from.slice();
				_for(arg, function(i) {
					if (i != '_from') self[i] = arg[i]
				});
				return self
			} else self._from = [];
			if (typeof arg == 'undefined') arg = [0, 0, 0, 0];
			var arr = arg instanceof Array ? arg : arguments;
			self.length = 0;
			for (i = 0; i < arr.length; i++) {
				n = arr[i];
				if (n != parseInt(n) || n < 0 || n > 255) _throw(arr[i]);
				self.push(n)
			}
			if (self.length != [4, 4, 4, 8, 8, 16, 4, 4, 8, 8, 8, 12, 12, 16, 16, 16][
					self[0] >> 4
				]) throw RangeError('Wrong UMP size');
			return self
		}
		UMP.prototype = [];
		UMP.prototype.constructor = UMP;
		UMP.prototype.isMidi = function() {
			return 2
		};
		UMP.prototype.isMidi2 = !0;
		UMP.prototype.dump = function() {
			var i;
			var s = '';
			for (i = 0; i < this.length; i++) s += String.fromCharCode(this[i]);
			return s
		};

		function _UMP() {}
		_UMP.prototype = UMP;
		UMP._sxid = 0x7f;
		UMP.sxId = function(id) {
			if (typeof id == 'undefined') id = UMP._sxid;
			if (id == this._sxid) return this;
			id = _7b(id);
			var ret = new _UMP();
			ret._ch = this._ch;
			ret._gr = this._gr;
			ret._sxid = id;
			return ret
		};
		UMP.ch = function(c) {
			if (c == this._ch || typeof c == 'undefined' && typeof this._ch ==
				'undefined') return this;
			var ret = new _UMP();
			if (typeof c != 'undefined') c = _ch(c);
			ret._ch = c;
			ret._gr = this._gr;
			ret._sxid = this._sxid;
			return ret
		};
		UMP.gr = function(g) {
			if (g == this._gr || typeof g == 'undefined' && typeof this._gr ==
				'undefined') return this;
			var ret = new _UMP();
			if (typeof g != 'undefined') g = _4b(g);
			ret._ch = this._ch;
			ret._gr = g;
			ret._sxid = this._sxid;
			return ret
		};
		UMP.prototype.getGroup = function() {
			if (!this[0]) return;
			var m = this[0] >> 4;
			if (m == 1 || m == 2 || m == 3 || m == 4 || m == 5 || m == 13) return this[
				0] & 15
		};
		var _zeros = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

		function _32a(a, b, c, d) {
			if (typeof b != 'undefined') return [_8b(a), _8b(b), _8b(c), _8b(d)];
			a = _32b(a);
			return [(a >> 24) & 255, (a >> 16) & 255, (a >> 8) & 255, a & 255]
		}

		function _f_32(x) {
			x = Math.floor(x * 0x100000000);
			return x > 0xffffffff ? 0xffffffff : x < 0 ? 0 : x
		}
		var _helperNN = {
			noop: function() {
				return [0, 0, 0, 0]
			},
			umpClock: function(n) {
				n = _16b(n);
				return [0, 0x10, n >> 8, n & 0xff]
			},
			umpTimestamp: function(n) {
				n = _16b(n);
				return [0, 0x20, n >> 8, n & 0xff]
			},
			umpTicksPQN: function(n) {
				n = _16b(n);
				return [0, 0x30, n >> 8, n & 0xff]
			},
			umpDelta: function(n) {
				n = n || 0;
				n = _20b(n);
				return [0, 0x40 + (n >> 16), (n >> 8) & 0xff, n & 0xff]
			},
			umpStartClip: function() {
				return [0xf0, 0x20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
			},
			umpEndClip: function() {
				return [0xf0, 0x21, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
			}
		};
		var _helperGN = {
			umpTempo: function(g, n) {
				return [0xd0 + _4b(g), 0x10, 0, 0].concat(_32a(n), [0, 0, 0, 0, 0, 0, 0,
					0
				])
			},
			umpBPM: function(g, n) {
				return _helperGN.umpTempo(g, Math.round(6000000000 / n))
			},
			umpTimeSignature: function(g, a, b) {
				var nn, cc, dd;
				var m = ('' + a).match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
				if (m) {
					nn = parseInt(m[1]);
					cc = parseInt(m[2])
				} else if (a == parseInt(a) && b == parseInt(b)) {
					nn = parseInt(a);
					cc = parseInt(b)
				}
				if (nn > 0 && nn < 0x100 && cc > 0 && !(cc & (cc - 1))) {
					dd = 0;
					for (cc >>= 1; cc; cc >>= 1) dd++;
					cc = Math.round(nn * 32 / (1 << dd));
					if (cc < 0x100) return [0xd0 + _4b(g), 0x10, 0, 1, nn, dd, cc, 0, 0, 0,
						0, 0, 0, 0, 0, 0
					]
				}
				throw RangeError('Wrong time signature ' + a + (typeof b == 'undefined' ?
					'' : '/' + b))
			}
		};
		var _helperGNX = {
			umpMetadata: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 0, t)
			},
			umpProjectName: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 1, t)
			},
			umpCompositionName: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 2, t)
			},
			umpClipName: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 3, t)
			},
			umpCopyright: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 4, t)
			},
			umpComposerName: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 5, t)
			},
			umpLyricistName: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 6, t)
			},
			umpArrangerName: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 7, t)
			},
			umpPublisherName: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 8, t)
			},
			umpPerformerName: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 9, t)
			},
			umpAccPerformerName: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 10, t)
			},
			umpRecordingDate: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 11, t)
			},
			umpRecordingLocation: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 1, 12, t)
			},
			umpText: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 2, 0, t)
			},
			umpLyrics: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 2, 1, t)
			},
			umpLyricsLanguage: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 2, 2, t)
			},
			umpRuby: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 2, 3, t)
			},
			umpRubyLanguage: function(g, t) {
				return _helperGCX.umpCustomText(g, 0, 1, 2, 4, t)
			},
			umpData: function(g, x, y) {
				if (typeof y == 'undefined') {
					y = x;
					x = 0
				}
				var i;
				var a = _slice(_bytes(y), 13);
				for (i = 0; i < a.length; i++) a[i] = [0x50 + _4b(g), _umpseqstat(a.length,
					i) * 16 + a[i].length, _8b(x)].concat(a[i], _zeros).slice(0, 16);
				return a
			}
		};
		var _noctrl = [0, 6, 32, 38, 98, 99, 100, 101];
		var _helperGC = {
			umpNoteOn: function(g, c, n, v, t, a) {
				if (typeof v == 'undefined') v = 0xffff;
				t = t || 0;
				a = a || 0;
				v = _16b(v);
				a = _16b(a);
				return [0x40 + _4b(g), 0x90 + _ch(c), _7bn(n), _8b(t), v >> 8, v & 255,
					a >> 8, a & 255
				]
			},
			umpNoteOff: function(g, c, n, v, t, a) {
				v = v || 0;
				t = t || 0;
				a = a || 0;
				v = _16b(v);
				a = _16b(a);
				return [0x40 + _4b(g), 0x80 + _ch(c), _7bn(n), _8b(t), v >> 8, v & 255,
					a >> 8, a & 255
				]
			},
			umpAftertouch: function(g, c, n, x, y, z, w) {
				return [0x40 + _4b(g), 0xa0 + _ch(c), _7bn(n), 0].concat(_32a(x, y, z, w))
			},
			umpAftertouchF: function(g, c, n, x) {
				return _helperGC.umpAftertouch(g, c, n, _f_32(x))
			},
			umpControl: function(g, c, n, x, y, z, w) {
				if (_noctrl.includes(n)) _throw(n);
				return [0x40 + _4b(g), 0xb0 + _ch(c), _7b(n), 0].concat(_32a(x, y, z, w))
			},
			umpPortamento: function(g, c, n) {
				return [0x40 + _4b(g), 0xb0 + _ch(c), 0x54, 0, _7bn(n), 0, 0, 0]
			},
			umpPressure: function(g, c, x, y, z, w) {
				return [0x40 + _4b(g), 0xd0 + _ch(c), 0, 0].concat(_32a(x, y, z, w))
			},
			umpPressureF: function(g, c, x) {
				return _helperGC.umpPressure(g, c, _f_32(x))
			},
			umpProgram: function(g, c, n, msb, lsb) {
				return typeof msb == 'undefined' && typeof lsb == 'undefined' ? [0x40 +
					_4b(g), 0xc0 + _ch(c), 0, 0, _7bn(n), 0, 0, 0
				] : typeof lsb == 'undefined' ? [0x40 + _4b(g), 0xc0 + _ch(c), 0, 1,
					_7bn(n), 0, _msb(msb), _lsb(msb)
				] : [0x40 + _4b(g), 0xc0 + _ch(c), 0, 1, _7bn(n), 0, _7b(msb), _7b(lsb)]
			},
			umpPitchBend: function(g, c, x, y, z, w) {
				return [0x40 + _4b(g), 0xe0 + _ch(c), 0, 0].concat(_32a(x, y, z, w))
			},
			umpPitchBendF: function(g, c, x) {
				return _helperGC.umpPitchBend(g, c, _f_32((x + 1) / 2))
			},
			umpPnPitchBend: function(g, c, n, x, y, z, w) {
				return [0x40 + _4b(g), 0x60 + _ch(c), _7bn(n), 0].concat(_32a(x, y, z, w))
			},
			umpPnPitchBendF: function(g, c, n, x) {
				return _helperGC.umpPnPitchBend(g, c, n, _f_32((x + 1) / 2))
			},
			umpRPN: function(g, c, b, n, x, y, z, w) {
				return [0x40 + _4b(g), 0x20 + _ch(c), _7b(b), _7b(n)].concat(_32a(x, y,
					z, w))
			},
			umpNRPN: function(g, c, b, n, x, y, z, w) {
				return [0x40 + _4b(g), 0x30 + _ch(c), _7b(b), _7b(n)].concat(_32a(x, y,
					z, w))
			},
			umpPnRPN: function(g, c, n, i, x, y, z, w) {
				return [0x40 + _4b(g), 0x00 + _ch(c), _7bn(n), _8b(i)].concat(_32a(x, y,
					z, w))
			},
			umpPnNRPN: function(g, c, n, i, x, y, z, w) {
				return [0x40 + _4b(g), 0x10 + _ch(c), _7bn(n), _8b(i)].concat(_32a(x, y,
					z, w))
			},
			umpFineTuning: function(g, c, x, y, z, w) {
				return _helperGC.umpRPN(g, c, 0, 1, x, y, z, w)
			},
			umpFineTuningF: function(g, c, x) {
				return _helperGC.umpFineTuning(g, c, MIDI.to32b(_01((x % 1 + 1) / 2, x)))
			},
			umpCoarseTuning: function(g, c, n) {
				return [0x40 + _4b(g), 0x20 + _ch(c), 0, 2, _7b(n) * 2, 0, 0, 0]
			},
			umpCoarseTuningF: function(g, c, x) {
				return _helperGC.umpCoarseTuning(g, c, 0x40 + (x - x % 1))
			},
			umpTuningProgram: function(g, c, n) {
				return [0x40 + _4b(g), 0x20 + _ch(c), 0, 3, _7b(n) * 2, 0, 0, 0]
			},
			umpTuningBank: function(g, c, n) {
				return [0x40 + _4b(g), 0x20 + _ch(c), 0, 4, _7b(n) * 2, 0, 0, 0]
			},
			umpPnManagement: function(g, c, n, m) {
				var a = m.toString().split('');
				var x = 0;
				for (var i = 0; i < a.length; i++) {
					if (a[i] == 'S' && !(x & 1)) x |= 1;
					else if (a[i] == 'D' && !(x & 2)) x |= 2;
					else {
						x = m;
						break
					}
				}
				return [0x40 + _4b(g), 0xf0 + _ch(c), _7bn(n), _8b(x), 0, 0, 0, 0]
			}
		};
		_helperGC.umpPnPressure = _helperGC.umpAftertouch;
		_helperGC.umpPnPressureF = _helperGC.umpAftertouchF;
		_helperGC.umpTranspose = _helperGC.umpCoarseTuningF;
		var _helperGCX = {
			umpTuningF: function(g, c, x) {
				return [_helperGC.umpCoarseTuningF(g, c, x), _helperGC.umpFineTuningF(g,
					c, x)]
			},
			umpTuningA: function(g, c, a) {
				return _helperGCX.umpTuningF(g, c, MIDI.shift(a))
			},
			umpCustomText: function(g, c, d, b, s, t) {
				var i;
				var a = [];
				t = JZZ.lib.toUTF8('' + t);
				for (i = 0; i < t.length; i++) a.push(t.charCodeAt(i));
				a = _slice(a, 12);
				for (i = 0; i < a.length; i++) a[i] = [0xd0 + _4b(g), _umpseqstat(a.length,
					i) * 64 + (d ? 16 : 0) + _ch(c), b, s].concat(a[i], _zeros).slice(0,
					16);
				return a
			},
			umpCMetadata: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 0, t)
			},
			umpCProjectName: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 1, t)
			},
			umpCCompositionName: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 2, t)
			},
			umpCClipName: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 3, t)
			},
			umpCCopyright: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 4, t)
			},
			umpCComposerName: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 5, t)
			},
			umpCLyricistName: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 6, t)
			},
			umpCArrangerName: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 7, t)
			},
			umpCPublisherName: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 8, t)
			},
			umpCPerformerName: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 9, t)
			},
			umpCAccPerformerName: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 10, t)
			},
			umpCRecordingDate: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 11, t)
			},
			umpCRecordingLocation: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 1, 12, t)
			},
			umpCText: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 2, 0, t)
			},
			umpCLyrics: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 2, 1, t)
			},
			umpCLyricsLanguage: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 2, 2, t)
			},
			umpCRuby: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 2, 3, t)
			},
			umpCRubyLanguage: function(g, c, t) {
				return _helperGCX.umpCustomText(g, c, 0, 2, 4, t)
			}
		};
		var _helpersUmp = {};

		function _copyHelperNN(name, func) {
			UMP[name] = function() {
				return new UMP(func.apply(this, arguments))
			};
			_helpersUmp[name] = function() {
				return this.send(func.apply(this, arguments))
			}
		}

		function _copyHelperGN(name, func) {
			UMP[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				return new UMP(func.apply(this, args))
			};
			_helpersUmp[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				return this.send(func.apply(this, args))
			}
		}

		function _copyHelperGNX(name, func) {
			UMP[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				var a = func.apply(this, args);
				for (var i = 0; i < a.length; i++) a[i] = new UMP(a[i]);
				return a
			};
			_helpersUmp[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				var a = func.apply(this, args);
				for (var i = 0; i < a.length; i++) this.send(a[i]);
				return this
			}
		}

		function _copyHelperGC(name, func) {
			UMP[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				if (typeof this._ch != 'undefined') args = [args[0]].concat([this._ch]).concat(
					args.slice(1));
				return new UMP(func.apply(this, args))
			};
			_helpersUmp[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				if (typeof this._ch != 'undefined') args = [args[0]].concat([this._ch]).concat(
					args.slice(1));
				return this.send(func.apply(this, args))
			}
		}

		function _copyHelperGCX(name, func) {
			UMP[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				if (typeof this._ch != 'undefined') args = [args[0]].concat([this._ch]).concat(
					args.slice(1));
				var a = func.apply(this, args);
				for (var i = 0; i < a.length; i++) a[i] = new UMP(a[i]);
				return a
			};
			_helpersUmp[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				if (typeof this._ch != 'undefined') args = [args[0]].concat([this._ch]).concat(
					args.slice(1));
				var a = func.apply(this, args);
				for (var i = 0; i < a.length; i++) this.send(a[i]);
				return this
			}
		}

		function _umpseqstat(n, i) {
			return n == 1 ? 0 : i == 0 ? 0x1 : i == n - 1 ? 0x3 : 0x2
		}

		function _slice(m, n) {
			var a = [];
			for (var x = m; x.length; x = x.slice(n)) a.push(x.slice(0, n));
			return a.length ? a : [
				[]
			]
		}

		function _sliceSX(gr, m) {
			var a = _slice(m.slice(1, m.length - 1), 6);
			for (var i = 0; i < a.length; i++) a[i] = new UMP([0x30 + gr, _umpseqstat(a
				.length, i) * 16 + a[i].length].concat(a[i], _zeros).slice(0, 8));
			return a
		}

		function _bytes(s) {
			var i;
			var a = [];
			if (typeof s == 'string')
				for (i = 0; i < s.length; i++) a.push(s.charCodeAt(i));
			else
				for (i = 0; i < s.length; i++) a.push(s[i]);
			for (i = 0; i < a.length; i++)
				if (a[i] != parseInt(a[i]) || a[i] < 0 || a[i] > 255) throw RangeError(
					'Bad data');
			return a
		}

		function _copyHelperSX(name, func) {
			UMP[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				return _sliceSX(_4b(args[0]), func.apply(this, args.slice(1)))
			};
			_helpersUmp[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				var a = _sliceSX(_4b(args[0]), func.apply(this, args.slice(1)));
				var g = this;
				for (var i = 0; i < a.length; i++) g = g.send(a[i]);
				return g
			}
		}

		function _copyHelperSXX(name, func) {
			UMP[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				var m = func.apply(this, args.slice(1));
				var a = [];
				for (var i = 0; i < m.length; i++) a = a.concat(_sliceSX(_4b(args[0]), m[
					i]));
				return a
			};
			_helpersUmp[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				var m = func.apply(this, args.slice(1));
				var g = this;
				for (var i = 0; i < m.length; i++) {
					var a = _sliceSX(_4b(args[0]), m[i]);
					for (var j = 0; j < a.length; j++) g = g.send(a[j]);
				}
				return g
			}
		}

		function _copyHelperM1N(name, func) {
			UMP[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				return new UMP([0x10 + _4b(args[0])].concat(func.apply(this, args.slice(1)),
					_zeros).slice(0, 4))
			};
			_helpersUmp[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				return this.send([0x10 + _4b(args[0])].concat(func.apply(this, args.slice(
					1)), _zeros).slice(0, 4))
			}
		}

		function _copyHelperM1C(name, func) {
			UMP[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				if (typeof this._ch != 'undefined') args = [args[0]].concat([this._ch]).concat(
					args.slice(1));
				return new UMP([0x20 + _4b(args[0])].concat(func.apply(this, args.slice(1)),
					_zeros).slice(0, 4))
			};
			_helpersUmp[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				if (typeof this._ch != 'undefined') args = [args[0]].concat([this._ch]).concat(
					args.slice(1));
				return this.send([0x20 + _4b(args[0])].concat(func.apply(this, args.slice(
					1)), _zeros).slice(0, 4))
			}
		}

		function _copyHelperM1CX(name, func) {
			UMP[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				if (typeof this._ch != 'undefined') args = [args[0]].concat([this._ch]).concat(
					args.slice(1));
				var a = func.apply(this, args.slice(1));
				for (var i = 0; i < a.length; i++) a[i] = new UMP([0x20 + _4b(args[0])].concat(
					a[i], _zeros).slice(0, 4));
				return a
			};
			_helpersUmp[name] = function() {
				var args = Array.prototype.slice.call(arguments);
				if (typeof this._gr != 'undefined') args = [this._gr].concat(args);
				if (typeof this._ch != 'undefined') args = [args[0]].concat([this._ch]).concat(
					args.slice(1));
				var a = func.apply(this, args.slice(1));
				var g = this;
				for (var i = 0; i < a.length; i++) g = g.send([0x20 + _4b(args[0])].concat(
					a[i], _zeros).slice(0, 4));
				return g
			}
		}
		_for(_helperNN, function(n) {
			_copyHelperNN(n, _helperNN[n])
		});
		_for(_helperGN, function(n) {
			_copyHelperGN(n, _helperGN[n])
		});
		_for(_helperGNX, function(n) {
			_copyHelperGNX(n, _helperGNX[n])
		});
		_for(_helperGC, function(n) {
			_copyHelperGC(n, _helperGC[n])
		});
		_for(_helperGCX, function(n) {
			_copyHelperGCX(n, _helperGCX[n])
		});
		_for(_helperNC, function(n) {
			_copyHelperM1N(n, _helperNC[n])
		});
		_for(_helperMPE, function(n) {
			_copyHelperM1C(n, _helperMPE[n])
		});
		_for(_helperCH, function(n) {
			_copyHelperM1C(n, _helperCH[n])
		});
		_for(_helperGCH, function(n) {
			_copyHelperM1CX(n, _helperGCH[n])
		});
		_for(_helperSX, function(n) {
			_copyHelperSX(n, _helperSX[n])
		});
		_for(_helperSXX, function(n) {
			_copyHelperSXX(n, _helperSXX[n])
		});

		function _copyUmpHelpers(M) {
			_for(_helpersUmp, function(n) {
				M.prototype[n] = _helpersUmp[n]
			})
		}
		_copyUmpHelpers(_M2);
		UMP.prototype.getTempo = function() {
			if (this.isTempo()) return (this[4] << 24) + (this[5] << 16) + (this[6] <<
				8) + this[7]
		};
		UMP.prototype.getBPM = function() {
			var n = this.getTempo();
			if (n) return Math.round(6000000000 / n);
		};
		UMP.prototype.getTimeSignature = function() {
			if (this.isTimeSignature()) return [this[4], 1 << this[5]]
		};
		UMP.prototype.getTicksPQN = function() {
			if (this.isTicksPQN()) return (this[2] << 8) + this[3]
		};
		UMP.prototype.getDelta = function() {
			if (this.isDelta()) return ((this[1] & 15) << 16) + (this[2] << 8) + this[
				3]
		};
		UMP.prototype.getStatus = function() {
			if (this.isFlex()) return this[1] >> 6;
			if (this.isData() || this.isSX()) return this[1] >> 4
		};
		UMP.prototype.isTempo = function() {
			return (this[0] >> 4) == 13 && (this[1] >> 4) == 1 && this[2] == 0 && this[
				3] == 0
		};
		UMP.prototype.isTimeSignature = function() {
			return (this[0] >> 4) == 13 && (this[1] >> 4) == 1 && this[2] == 0 && this[
				3] == 1
		};
		UMP.prototype.isTicksPQN = function() {
			return this[0] == 0 && (this[1] >> 4) == 3
		};
		UMP.prototype.isDelta = function() {
			return this[0] == 0 && (this[1] >> 4) == 4
		};
		UMP.prototype.isStartClip = function() {
			return this.match([0xf0, 0x20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
		};
		UMP.prototype.isEndClip = function() {
			return this.match([0xf0, 0x21, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
		};
		UMP.prototype.isData = function() {
			return (this[0] & 0xf0) == 0x50
		};
		UMP.prototype.isFlex = function() {
			return (this[0] & 0xf0) == 0xd0
		};
		UMP.prototype.isText = function() {
			return (this[0] & 0xf0) == 0xd0 && (this[2] == 1 || this[2] == 2)
		};
		UMP.prototype.isSX = function() {
			return (this[0] & 0xf0) == 0x30
		};
		UMP.prototype.isNoteOn = function() {
			var c = (this[0] || 0) >> 4;
			var d = (this[1] || 0) >> 4;
			if (c == 4) return d == 9;
			else if (c == 2) return d == 9 && !!this[3];
			return !1
		};
		UMP.prototype.isNoteOff = function() {
			var c = (this[0] || 0) >> 4;
			var d = (this[1] || 0) >> 4;
			if (c == 4) return d == 8;
			else if (c == 2) return d == 8 || (d == 9 && !this[3]);
			return !1
		};
		UMP.prototype.label = MIDI.prototype.label;
		UMP.prototype.toString = MIDI.prototype.toString;
		UMP.prototype._str = function() {
			var t = this._string();
			return t ? _hexx(this) + ' -- ' + t : _hexx(this)
		};
		UMP.prototype._string = function() {
			var n, s, ss;
			var t = this[0] >> 4;
			if (t == 1 || t == 2) return new MIDI(this.slice(1))._string();
			else if (t == 0) {
				n = this[1] >> 4;
				s = ['NOOP', 'JR Clock', 'JR Timestamp', 'Ticks Per Quarter Note',
					'Delta Ticks'
				][n]
			} else if (t == 3) {
				s = 'SysEx'
			} else if (t == 4) {
				n = this[1] >> 4;
				s = {
					0: 'Registered Per-Note Controller',
					1: 'Assignable Per-Note Controller',
					2: 'Registered Controller',
					3: 'Assignable Controller',
					4: 'Relative Registered Controller',
					5: 'Relative Assignable Controller',
					6: 'Per-Note Pitch Bend',
					8: 'Note Off',
					9: 'Note On',
					10: 'Poly Pressure',
					11: 'Control Change',
					12: 'Program Change',
					13: 'Channel Pressure',
					14: 'Pitch Bend',
					15: 'Per-Note Management'
				}[n];
				if (n == 11) {
					s = {
						84: 'Portamento'
					}[this[2]] || s
				}
				if (n == 2) {
					ss = {
						'0000': 'Pitch Bend Sensitivity',
						'0001': 'Fine Tuning',
						'0002': 'Coarse Tuning',
						'0003': 'Select Tuning Program',
						'0004': 'Select Tuning Bank',
						'0005': 'Vibrato Depth Range',
						'7f7f': 'NONE'
					}[__hex(this[2]) + '' + __hex(this[3])];
					if (ss) s += ': ' + ss
				}
			} else if (t == 5) {
				s = 'Data'
			} else if (t == 13) {
				n = this[2];
				if (n == 0) {
					n = this[3];
					s = {
						0: 'Tempo ',
						1: 'Time Signature ',
						2: 'Metronome',
						5: 'Key Signature',
						6: 'Chord Name'
					}[n];
					if (n == 0) s += this.getBPM() + ' BPM';
					else if (n == 1) s += this.getTimeSignature().join('/');
				} else if (n == 1) {
					n = this[3];
					s = {
						0: 'Metadata',
						1: 'Project Name',
						2: 'Composition Name',
						3: 'Clip Name',
						4: 'Copyright',
						5: 'Composer Name',
						6: 'Lyricist Name',
						7: 'Arranger Name',
						8: 'Publisher Name',
						9: 'Primary Performer Name',
						10: 'Accompanying Performer Name',
						11: 'Recording Date',
						12: 'Recording Location'
					}[n] || 'Unknown Text'
				} else if (n == 2) {
					n = this[3];
					s = {
						0: 'Text',
						1: 'Lyrics',
						2: 'Lyrics Language',
						3: 'Ruby',
						4: 'Ruby Language'
					}[n] || 'Unknown Text'
				}
			}
			if (t == 15) {
				s = {
					0x20: 'Start of Clip',
					0x21: 'End of Clip'
				}[this[1]]
			}
			return s
		};
		UMP.prototype._stamp = MIDI.prototype._stamp;
		UMP.prototype._unstamp = MIDI.prototype._unstamp;
		UMP.prototype._stamped = MIDI.prototype._stamped;
		UMP.prototype.match = MIDI.prototype.match;
		JZZ.UMP = UMP;
		_J.prototype.UMP = UMP;
		JZZ.MIDI2 = UMP;
		_J.prototype.MIDI2 = UMP;

		function _16_7(a, b) {
			var n = a * 0x100 + b;
			return n ? (n >> 9) || 1 : 0
		}

		function _32_7(a, b, c, d) {
			var n = a * 0x1000000 + b * 0x10000 + c * 0x100 + d;
			return (n >> 25) & 127
		}

		function _grp(m, g) {
			m.gr = g;
			return m
		}

		function _m2m1(msg) {
			if (msg.isMidi2) {
				var n, c, x;
				var t = msg[0] >> 4;
				var g = msg[0] & 15;
				if (t == 1 || t == 2) {
					this._emit(_grp(new MIDI(msg.slice(1)), g))
				} else if (t == 3) {
					c = msg[1] >> 4;
					n = msg[1] & 15;
					if (c == 0) {
						this._emit(_grp(new MIDI([0xf0].concat(msg.slice(2, 2 + n), [0xf7])), g));
						this._sx[g] = undefined
					} else if (c == 1) {
						this._sx[g] = msg.slice(2, 2 + n)
					} else if (c == 2) {
						if (this._sx[g]) this._sx[g] = this._sx[g].concat(msg.slice(2, 2 + n));
					} else if (c == 3) {
						if (this._sx[g]) this._emit(_grp(new MIDI([0xf0].concat(this._sx[g], msg
							.slice(2, 2 + n), [0xf7])), g));
						this._sx[g] = undefined
					}
				} else if (t == 4) {
					n = msg[1] >> 4;
					c = msg[1] & 15;
					if (n == 2 || n == 3) {
						this._emit(_grp(new MIDI([0xb0 + c, n == 2 ? 101 : 99, msg[2]]), g));
						this._emit(_grp(new MIDI([0xb0 + c, n == 2 ? 100 : 98, msg[3]]), g));
						this._emit(_grp(new MIDI([0xb0 + c, 6, msg[4] >> 1]), g));
						this._emit(_grp(new MIDI([0xb0 + c, 38, (msg[4] & 1) * 64 + (msg[4] >> 2)]),
							g))
					} else if (n == 8 || n == 9) {
						this._emit(_grp(new MIDI([msg[1], msg[2], _16_7(msg[4], msg[5])]), g))
					}
					if (n == 10) {
						this._emit(_grp(new MIDI([msg[1], msg[2], _32_7(msg[4], msg[5], msg[6],
							msg[7])]), g))
					}
					if (n == 11) {
						if (_noctrl.includes(msg[2])) return;
						this._emit(_grp(new MIDI([msg[1], msg[2], _32_7(msg[4], msg[5], msg[6],
							msg[7])]), g))
					}
					if (n == 13) {
						this._emit(_grp(new MIDI([msg[1], _32_7(msg[4], msg[5], msg[6], msg[7])]),
							g))
					}
					if (n == 14) {
						x = (msg[4] * 0x1000000 + msg[5] * 0x10000 + msg[6] * 0x100 + msg[4]) >>
							18;
						this._emit(_grp(new MIDI([msg[1], x & 127, (x >> 7) & 127]), g))
					} else if (n == 12) {
						if (msg[3]) {
							this._emit(_grp(new MIDI([0xb0 + c, 0, msg[6]]), g));
							this._emit(_grp(new MIDI([0xb0 + c, 32, msg[7]]), g))
						}
						this._emit(_grp(new MIDI([msg[1], msg[4]]), g))
					}
				}
			} else this._emit(msg)
		}

		function M2M1() {
			var self = new _M();
			self._sx = [];
			self._receive = _m2m1;
			self._resume();
			return self.MIDI2()
		}
		JZZ.M2M1 = M2M1;
		_J.prototype.M2M1 = JZZ.M2M1;

		function _m1m2(msg) {
			if (!msg.isMidi2) {
				var gr = msg.gr >= 0 && msg.gr <= 15 ? msg.gr : 0;
				if (msg[0] >= 0x80 && msg[0] < 0xf0) {
					this._emit(JZZ.MIDI2([0x20 + gr].concat(msg.slice(), _zeros).slice(0, 4)))
				} else if (msg[0] > 0xf0 && msg[0] <= 0xff && msg[0] != 0xf7) {
					this._emit(JZZ.MIDI2([0x10 + gr].concat(msg.slice(), _zeros).slice(0, 4)))
				} else if (msg.isFullSysEx()) {
					var a = _sliceSX(gr, msg.slice());
					for (var i = 0; i < a.length; i++) this._emit(JZZ.MIDI2(a[i]));
				}
			} else this._emit(msg)
		}

		function M1M2() {
			var self = new _M();
			self._receive = _m1m2;
			self._resume();
			return self
		}
		JZZ.M1M2 = M1M2;
		_J.prototype.M1M2 = JZZ.M1M2;
		JZZ.lib = {};
		JZZ.lib.now = _now;
		JZZ.lib.schedule = _schedule;
		JZZ.lib.R = _R;
		var _sch_list = [];
		var _sch_worker;
		var _sch_count = 0;
		try {
			var _blob = URL.createObjectURL(new Blob(['(', function() {
				function tick() {
					postMessage({});
					setTimeout(tick, 0)
				}
				tick()
			}.toString(), ')()'], {
				type: 'application/javascript'
			}));
			var _sch_tick = function() {
				var n = _sch_list.length;
				for (var i = 0; i < n; i++) _sch_list.shift()();
				_sch_count++;
				if (_sch_count > 20 && _sch_worker) {
					_sch_worker.terminate();
					_sch_worker = undefined
				}
			};
			var _sch = function(x) {
				_sch_list.push(x);
				_sch_count = 0;
				if (!_sch_worker) {
					_sch_worker = new Worker(_blob);
					_sch_worker.onmessage = _sch_tick
				}
			};
			_sch(function() {
				JZZ.lib.schedule = _sch
			})
		} catch (e) {}
		JZZ.lib.openMidiOut = function(name, engine) {
			var port = new _M();
			engine._openOut(port);
			port._info = engine._info(name);
			return port
		};
		JZZ.lib.openMidiIn = function(name, engine) {
			var port = new _M();
			engine._openIn(port);
			port._info = engine._info(name);
			return port
		};
		JZZ.lib.registerMidiOut = function(name, engine) {
			var x = engine._info(name);
			for (var i = 0; i < _virtual._outs.length; i++)
				if (_virtual._outs[i].name == x.name) return !1;
			x.engine = engine;
			_virtual._outs.push(x);
			if (_jzz) {
				_postRefresh();
				if (_jzz._bad) {
					_jzz._repair();
					_jzz._resume()
				}
			}
			return !0
		};
		JZZ.lib.registerMidiIn = function(name, engine) {
			var x = engine._info(name);
			for (var i = 0; i < _virtual._ins.length; i++)
				if (_virtual._ins[i].name == x.name) return !1;
			x.engine = engine;
			_virtual._ins.push(x);
			if (_jzz) {
				_postRefresh();
				if (_jzz._bad) {
					_jzz._repair();
					_jzz._resume()
				}
			}
			return !0
		};
		JZZ.lib.unregisterMidiOut = function(name) {
			for (var i = 0; i < _virtual._outs.length; i++)
				if (_virtual._outs[i].name == name) {
					_virtual._outs.splice(i, i + 1);
					if (_jzz) _postRefresh();
					return !0
				}
			return !1
		};
		JZZ.lib.unregisterMidiIn = function(name) {
			for (var i = 0; i < _virtual._ins.length; i++)
				if (_virtual._ins[i].name == name) {
					_virtual._ins.splice(i, i + 1);
					if (_jzz) _postRefresh();
					return !0
				}
			return !1
		};
		JZZ.lib.plug = function(x) {
			for (var i = 0; i < _plugged.length; i++)
				if (_plugged[i] == x) return;
			_plugged.push(x)
		};
		JZZ.lib.unplug = function(x) {
			for (var i = 0; i < _plugged.length; i++)
				if (_plugged[i] == x) {
					_plugged.splice(i, 1);
					return
				}
		};
		var _ac;

		function _initAudioContext() {
			if (!_ac && typeof window !== 'undefined') {
				var AudioContext = window.AudioContext || window.webkitAudioContext;
				if (AudioContext) {
					_ac = new AudioContext();
					if (_ac && !_ac.createGain) _ac.createGain = _ac.createGainNode;
					var _activateAudioContext = function() {
						if (_ac.state != 'running') {
							_ac.resume();
							var osc = _ac.createOscillator();
							var gain = _ac.createGain();
							try {
								gain.gain.value = 0
							} catch (err) {}
							gain.gain.setTargetAtTime(0, _ac.currentTime, 0.01);
							osc.connect(gain);
							gain.connect(_ac.destination);
							if (!osc.start) osc.start = osc.noteOn;
							if (!osc.stop) osc.stop = osc.noteOff;
							osc.start(0.1);
							osc.stop(0.11)
						} else if (typeof document != 'undefined') {
							document.removeEventListener('touchstart', _activateAudioContext);
							document.removeEventListener('touchend', _activateAudioContext);
							document.removeEventListener('mousedown', _activateAudioContext);
							document.removeEventListener('keydown', _activateAudioContext)
						}
					};
					if (typeof document != 'undefined') {
						document.addEventListener('touchstart', _activateAudioContext);
						document.addEventListener('touchend', _activateAudioContext);
						document.addEventListener('mousedown', _activateAudioContext);
						document.addEventListener('keydown', _activateAudioContext)
					}
				}
			}
		}
		JZZ.lib.copyMidiHelpers = _copyMidiHelpers;
		JZZ.lib.copyMidi2Helpers = _copyUmpHelpers;
		JZZ.lib.copyUmpHelpers = _copyUmpHelpers;
		JZZ.lib.getAudioContext = function() {
			_initAudioContext();
			return _ac
		};
		JZZ.lib.closeAudioContext = function() {
			if (_ac) _ac.close();
			_ac = undefined
		};
		var _b64 =
			'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
		JZZ.lib.fromBase64 = function(input) {
			var output = '';
			var chr1, chr2, chr3;
			var enc1, enc2, enc3, enc4;
			var i = 0;
			input = input.replace(/[^A-Za-z0-9+/=]/g, '');
			while (i < input.length) {
				enc1 = _b64.indexOf(input.charAt(i++));
				enc2 = _b64.indexOf(input.charAt(i++));
				enc3 = _b64.indexOf(input.charAt(i++));
				enc4 = _b64.indexOf(input.charAt(i++));
				chr1 = (enc1 << 2) | (enc2 >> 4);
				chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
				chr3 = ((enc3 & 3) << 6) | enc4;
				output = output + String.fromCharCode(chr1);
				if (enc3 != 64) {
					output = output + String.fromCharCode(chr2)
				}
				if (enc4 != 64) {
					output = output + String.fromCharCode(chr3)
				}
			}
			return output
		};
		JZZ.lib.toBase64 = function(data) {
			var o1, o2, o3, h1, h2, h3, h4, bits, i = 0,
				ac = 0,
				enc = '',
				arr = [];
			if (!data) return data;
			do {
				o1 = data.charCodeAt(i++);
				o2 = data.charCodeAt(i++);
				o3 = data.charCodeAt(i++);
				bits = o1 << 16 | o2 << 8 | o3;
				h1 = bits >> 18 & 0x3f;
				h2 = bits >> 12 & 0x3f;
				h3 = bits >> 6 & 0x3f;
				h4 = bits & 0x3f;
				arr[ac++] = _b64.charAt(h1) + _b64.charAt(h2) + _b64.charAt(h3) + _b64.charAt(
					h4)
			} while (i < data.length);
			enc = arr.join('');
			var r = data.length % 3;
			return (r ? enc.slice(0, r - 3) + '==='.slice(r) : enc)
		};
		JZZ.lib.fromUTF8 = function(data) {
			data = typeof data == 'undefined' ? '' : '' + data;
			var out = '';
			var i, n, m;
			for (i = 0; i < data.length; i++) {
				n = data.charCodeAt(i);
				if (n > 0xff) return data;
				if (n < 0x80) out += data[i];
				else if ((n & 0xe0) == 0xc0) {
					n = (n & 0x1f) << 6;
					i++;
					if (i >= data.length) return data;
					m = data.charCodeAt(i);
					if ((m & 0xc0) != 0x80) return data;
					n += (m & 0x3f);
					out += String.fromCharCode(n)
				} else if ((n & 0xf0) == 0xe0) {
					n = (n & 0x0f) << 12;
					i++;
					if (i >= data.length) return data;
					m = data.charCodeAt(i);
					if ((m & 0xc0) != 0x80) return data;
					n += (m & 0x3f) << 6;
					i++;
					if (i >= data.length) return data;
					m = data.charCodeAt(i);
					if ((m & 0xc0) != 0x80) return data;
					n += (m & 0x3f);
					out += String.fromCharCode(n)
				} else if ((n & 0xf8) == 0xf0) {
					n = (n & 0x07) << 18;
					i++;
					if (i >= data.length) return data;
					m = data.charCodeAt(i);
					if ((m & 0xc0) != 0x80) return data;
					n += (m & 0x3f) << 12;
					i++;
					if (i >= data.length) return data;
					m = data.charCodeAt(i);
					if ((m & 0xc0) != 0x80) return data;
					n += (m & 0x3f) << 6;
					i++;
					if (i >= data.length) return data;
					m = data.charCodeAt(i);
					if ((m & 0xc0) != 0x80) return data;
					n += (m & 0x3f);
					if (n > 0x10ffff) return data;
					n -= 0x10000;
					out += String.fromCharCode(0xd800 + (n >> 10));
					out += String.fromCharCode(0xdc00 + (n & 0x3ff))
				}
			}
			return out
		};
		JZZ.lib.toUTF8 = function(data) {
			data = typeof data == 'undefined' ? '' : '' + data;
			var out = '';
			var i, n;
			for (i = 0; i < data.length; i++) {
				n = data.charCodeAt(i);
				if (n < 0x80) out += data[i];
				else if (n < 0x800) {
					out += String.fromCharCode(0xc0 + (n >> 6));
					out += String.fromCharCode(0x80 + (n & 0x3f))
				} else if (n < 0x10000) {
					out += String.fromCharCode(0xe0 + (n >> 12));
					out += String.fromCharCode(0x80 + ((n >> 6) & 0x3f));
					out += String.fromCharCode(0x80 + (n & 0x3f))
				} else {
					out += String.fromCharCode(0xf0 + (n >> 18));
					out += String.fromCharCode(0x80 + ((n >> 12) & 0x3f));
					out += String.fromCharCode(0x80 + ((n >> 6) & 0x3f));
					out += String.fromCharCode(0x80 + (n & 0x3f))
				}
			}
			return out
		};
		var _wma = [];
		var _outputMap = {};
		var _inputMap = {};

		function DOMException(name, message, code) {
			this.name = name;
			this.message = message;
			this.code = code
		}

		function MIDIConnectionEvent(port, target) {
			this.bubbles = !1;
			this.cancelBubble = !1;
			this.cancelable = !1;
			this.currentTarget = target;
			this.defaultPrevented = !1;
			this.eventPhase = 0;
			this.path = [];
			this.port = port;
			this.returnValue = !0;
			this.srcElement = target;
			this.target = target;
			this.timeStamp = _now();
			this.type = 'statechange'
		}

		function MIDIMessageEvent(port, data) {
			this.bubbles = !1;
			this.cancelBubble = !1;
			this.cancelable = !1;
			this.currentTarget = port;
			this.data = data;
			this.defaultPrevented = !1;
			this.eventPhase = 0;
			this.path = [];
			this.receivedTime = _now();
			this.returnValue = !0;
			this.srcElement = port;
			this.target = port;
			this.timeStamp = this.receivedTime;
			this.type = 'midimessage'
		}

		function _statechange(p, a) {
			if (p) {
				if (p.onstatechange) p.onstatechange(new MIDIConnectionEvent(p, p));
				if (a.onstatechange) a.onstatechange(new MIDIConnectionEvent(p, a));
			}
		}

		function MIDIInput(a, p) {
			var self = this;
			var _open = !1;
			var _ochng = null;
			var _onmsg = null;
			this.type = 'input';
			this.id = p.id;
			this.name = p.name;
			this.manufacturer = p.man;
			this.version = p.ver;
			try {
				Object.defineProperty(this, 'state', {
					get: function() {
						return p.connected ? 'connected' : 'disconnected'
					},
					enumerable: !0
				})
			} catch (e) {
				this.state = p.connected ? 'connected' : 'disconnected'
			}
			try {
				Object.defineProperty(this, 'connection', {
					get: function() {
						return _open ? p.proxy ? 'open' : 'pending' : 'closed'
					},
					enumerable: !0
				})
			} catch (e) {
				this.connection = 'closed'
			}
			try {
				Object.defineProperty(this, 'onmidimessage', {
					get: function() {
						return _onmsg
					},
					set: function(value) {
						if (_func(value)) {
							_onmsg = value;
							if (!_open) self.open().then(_nop, _nop);
						} else _onmsg = null
					},
					enumerable: !0
				})
			} catch (e) {
				this.onmidimessage = null
			}
			try {
				Object.defineProperty(this, 'onstatechange', {
					get: function() {
						return _ochng
					},
					set: function(value) {
						if (_func(value)) _ochng = value;
						else _ochng = null
					},
					enumerable: !0
				})
			} catch (e) {
				this.onstatechange = null
			}
			this.open = function() {
				return new Promise(function(resolve, reject) {
					if (_open) resolve(self);
					else {
						p.open().then(function() {
							if (!_open) {
								_open = !0;
								_statechange(self, a)
							}
							resolve(self)
						}, function() {
							reject(new DOMException('InvalidAccessError',
								'Port is not available', 15))
						})
					}
				})
			};
			this.close = function() {
				return new Promise(function(resolve) {
					if (_open) {
						_open = !1;
						p.close();
						_statechange(self, a)
					}
					resolve(self)
				})
			};
			try {
				Object.freeze(this)
			} catch (e) {}
		}

		function _split(q) {
			var i, k;
			while (q.length) {
				for (i = 0; i < q.length; i++)
					if (q[i] == parseInt(q[i]) && q[i] >= 0x80 && q[i] <= 0xff && q[i] !=
						0xf7) break;
				q.splice(0, i);
				if (!q.length) return;
				if (q[0] == 0xf0) {
					for (i = 1; i < q.length; i++)
						if (q[i] == 0xf7) break;
					if (i == q.length) return;
					return q.splice(0, i + 1)
				} else {
					k = _datalen(q[0]) + 1;
					if (k > q.length) return;
					for (i = 1; i < k; i++)
						if (q[i] != parseInt(q[i]) || q[i] < 0 || q[i] >= 0x80) break;
					if (i == k) return q.splice(0, i);
					else q.splice(0, i)
				}
			}
		}

		function _InputProxy(id, name, man, ver) {
			var self = this;
			this.id = id;
			this.name = name;
			this.man = man;
			this.ver = ver;
			this.connected = !0;
			this.ports = [];
			this.pending = [];
			this.proxy = undefined;
			this.queue = [];
			this.onmidi = function(msg) {
				var m;
				self.queue = self.queue.concat(msg.slice());
				for (m = _split(self.queue); m; m = _split(self.queue)) {
					for (i = 0; i < self.ports.length; i++) {
						if (self.ports[i][0].onmidimessage && (m[0] != 0xf0 || self.ports[i][1])) {
							self.ports[i][0].onmidimessage(new MIDIMessageEvent(self, new Uint8Array(
								m)))
						}
					}
				}
			}
		}
		_InputProxy.prototype.open = function() {
			var self = this;
			return new Promise(function(resolve, reject) {
				var i;
				if (self.proxy || !self.connected) resolve();
				else {
					self.pending.push([resolve, reject]);
					if (self.pending.length == 1) {
						JZZ().openMidiIn(self.name).or(function() {
							for (i = 0; i < self.pending.length; i++) self.pending[i][1]();
							self.pending = []
						}).and(function() {
							self.proxy = this;
							self.proxy.connect(self.onmidi);
							for (i = 0; i < self.pending.length; i++) self.pending[i][0]();
							self.pending = []
						})
					}
				}
			})
		};
		_InputProxy.prototype.close = function() {
			var i;
			if (this.proxy) {
				for (i = 0; i < this.ports.length; i++)
					if (this.ports[i].connection == 'open') return;
				this.proxy.close();
				this.proxy = undefined
			}
		};
		_InputProxy.prototype.disconnect = function() {
			this.connected = !1;
			if (this.proxy) {
				this.proxy.close();
				this.proxy = undefined
			}
		};
		_InputProxy.prototype.reconnect = function() {
			var self = this;
			var i, p;
			var a = [];
			this.connected = !0;
			for (i = 0; i < _wma.length; i++) {
				p = _wma[i].inputs.get(this.id);
				if (p.connection == 'closed') _statechange(p, _wma[i]);
				else a.push([p, _wma[i]])
			}
			if (a.length) {
				JZZ()._openMidiInNR(self.name).or(function() {
					for (i = 0; i < a.length; i++) a[i][0].close();
				}).and(function() {
					self.proxy = this;
					self.proxy.connect(self.onmidi);
					for (i = 0; i < a.length; i++) _statechange(a[i][0], a[i][1]);
				})
			}
		};

		function _datalen(x) {
			if (x >= 0x80 && x <= 0xbf || x >= 0xe0 && x <= 0xef || x == 0xf2) return 2;
			if (x >= 0xc0 && x <= 0xdf || x == 0xf1 || x == 0xf3) return 1;
			return 0
		}
		var _epr = "Failed to execute 'send' on 'MIDIOutput': ";

		function _validate(arr, sysex) {
			var i, k;
			var msg;
			var data = [];
			for (i = 0; i < arr.length; i++) {
				if (arr[i] != parseInt(arr[i]) || arr[i] < 0 || arr[i] > 255) throw TypeError(
					_epr + arr[i] + ' is not a UInt8 value.');
			}
			k = 0;
			for (i = 0; i < arr.length; i++) {
				if (!k) {
					if (arr[i] < 0x80) throw TypeError(_epr +
						'Running status is not allowed at index ' + i + ' (' + arr[i] + ').');
					if (arr[i] == 0xf7) throw TypeError(_epr +
						'Unexpected end of system exclusive message at index ' + i + ' (' + arr[
							i] + ').');
					msg = [arr[i]];
					data.push(msg);
					if (arr[i] == 0xf0) {
						if (!sysex) throw new DOMException('InvalidAccessError', _epr +
							'System exclusive messag is not allowed at index ' + i + ' (' + arr[i] +
							').', 15);
						k = -1;
						for (; i < arr.length; i++) {
							msg.push(arr[i]);
							if (arr[i] == 0xf7) {
								k = 0;
								break
							}
						}
					} else {
						k = _datalen(arr[i])
					}
				} else {
					if (arr[i] > 0x7f) throw TypeError(_epr +
						'Unexpected status byte at index ' + i + ' (' + arr[i] + ').');
					msg.push(arr[i]);
					k--
				}
			}
			if (k) throw TypeError(_epr + 'Message is incomplete');
			return [data]
		}

		function MIDIOutput(a, p) {
			var self = this;
			var _open = !1;
			var _ochng = null;
			this.type = 'output';
			this.id = p.id;
			this.name = p.name;
			this.manufacturer = p.man;
			this.version = p.ver;
			try {
				Object.defineProperty(this, 'state', {
					get: function() {
						return p.connected ? 'connected' : 'disconnected'
					},
					enumerable: !0
				})
			} catch (e) {
				this.state = p.connected ? 'connected' : 'disconnected'
			}
			try {
				Object.defineProperty(this, 'connection', {
					get: function() {
						return _open ? p.proxy ? 'open' : 'pending' : 'closed'
					},
					enumerable: !0
				})
			} catch (e) {
				this.connection = 'closed'
			}
			try {
				Object.defineProperty(this, 'onstatechange', {
					get: function() {
						return _ochng
					},
					set: function(value) {
						if (_func(value)) _ochng = value;
						else _ochng = null
					},
					enumerable: !0
				})
			} catch (e) {
				this.onstatechange = null
			}
			this.open = function() {
				return new Promise(function(resolve, reject) {
					if (_open) resolve(self);
					else {
						p.open().then(function() {
							if (!_open) {
								_open = !0;
								_statechange(self, a)
							}
							resolve(self)
						}, function() {
							reject(new DOMException('InvalidAccessError',
								'Port is not available', 15))
						})
					}
				})
			};
			this.close = function() {
				return new Promise(function(resolve) {
					if (_open) {
						_open = !1;
						self.clear();
						p.close();
						_statechange(self, a)
					}
					resolve(self)
				})
			};
			this.clear = function() {};
			this.send = function(data, timestamp) {
				_validate(data, a.sysexEnabled);
				if (!p.connected) throw new DOMException('InvalidStateError',
					'Port is not connected', 11);
				if (_open) {
					var now = _now();
					if (timestamp > now) setTimeout(function() {
						p.proxy.send(data)
					}, timestamp - now);
					else p.proxy.send(data)
				} else this.open().then(function() {
					self.send(data, timestamp)
				}, _nop)
			};
			try {
				Object.freeze(this)
			} catch (e) {}
		}

		function _OutputProxy(id, name, man, ver) {
			this.id = id;
			this.name = name;
			this.man = man;
			this.ver = ver;
			this.connected = !0;
			this.ports = [];
			this.pending = [];
			this.proxy = undefined
		}
		_OutputProxy.prototype.open = function() {
			var self = this;
			return new Promise(function(resolve, reject) {
				var i;
				if (self.proxy || !self.connected) resolve();
				else {
					self.pending.push([resolve, reject]);
					if (self.pending.length == 1) {
						JZZ().openMidiOut(self.name).or(function() {
							for (i = 0; i < self.pending.length; i++) self.pending[i][1]();
							self.pending = []
						}).and(function() {
							self.proxy = this;
							for (i = 0; i < self.pending.length; i++) self.pending[i][0]();
							self.pending = []
						})
					}
				}
			})
		};
		_OutputProxy.prototype.close = function() {
			var i;
			if (this.proxy) {
				for (i = 0; i < this.ports.length; i++)
					if (this.ports[i].connection == 'open') return;
				this.proxy.close();
				this.proxy = undefined
			}
		};
		_OutputProxy.prototype.disconnect = function() {
			this.connected = !1;
			if (this.proxy) {
				this.proxy.close();
				this.proxy = undefined
			}
		};
		_OutputProxy.prototype.reconnect = function() {
			var self = this;
			var i, p;
			var a = [];
			this.connected = !0;
			for (i = 0; i < _wma.length; i++) {
				p = _wma[i].outputs.get(this.id);
				if (p.connection == 'closed') _statechange(p, _wma[i]);
				else a.push([p, _wma[i]])
			}
			if (a.length) {
				JZZ()._openMidiOutNR(self.name).or(function() {
					for (i = 0; i < a.length; i++) a[i][0].close();
				}).and(function() {
					self.proxy = this;
					for (i = 0; i < a.length; i++) _statechange(a[i][0], a[i][1]);
				})
			}
		};

		function _Maplike(data) {
			this.has = function(id) {
				return data.hasOwnProperty(id) && data[id].connected
			};
			this.keys = function() {
				try {
					var m = new Map();
					for (var id in data)
						if (this.has(id)) m.set(id, this.get(id));
					return m.keys()
				} catch (e) {}
			};
			this.values = function() {
				try {
					var m = new Map();
					for (var id in data)
						if (this.has(id)) m.set(id, this.get(id));
					return m.values()
				} catch (e) {}
			};
			this.entries = function() {
				try {
					var m = new Map();
					for (var id in data)
						if (this.has(id)) m.set(id, this.get(id));
					return m.entries()
				} catch (e) {}
			};
			this.forEach = function(fun, self) {
				if (typeof self == 'undefined') self = this;
				for (var id in data)
					if (this.has(id)) fun.call(self, this.get(id), id, this);
			};
			try {
				Object.defineProperty(this, 'size', {
					get: function() {
						var len = 0;
						for (var id in data)
							if (this.has(id)) len++;
						return len
					},
					enumerable: !0
				});
			} catch (e) {
				this.size = 0
			}
		}

		function MIDIInputMap(_access, _inputs) {
			this.get = function(id) {
				if (_inputMap.hasOwnProperty(id) && _inputMap[id].connected) {
					if (!_inputs[id]) {
						_inputs[id] = new MIDIInput(_access, _inputMap[id]);
						_inputMap[id].ports.push([_inputs[id], _access.sysexEnabled])
					}
					return _inputs[id]
				}
			};
			try {
				Object.freeze(this)
			} catch (e) {}
		}
		MIDIInputMap.prototype = new _Maplike(_inputMap);
		MIDIInputMap.prototype.constructor = MIDIInputMap;

		function MIDIOutputMap(_access, _outputs) {
			this.get = function(id) {
				if (_outputMap.hasOwnProperty(id) && _outputMap[id].connected) {
					if (!_outputs[id]) {
						_outputs[id] = new MIDIOutput(_access, _outputMap[id]);
						_outputMap[id].ports.push([_outputs[id], _access.sysexEnabled])
					}
					return _outputs[id]
				}
			};
			try {
				Object.freeze(this)
			} catch (e) {}
		}
		MIDIOutputMap.prototype = new _Maplike(_outputMap);
		MIDIOutputMap.prototype.constructor = MIDIOutputMap;

		function _wm_watch(x) {
			var i, k, p, a;
			for (i = 0; i < x.inputs.added.length; i++) {
				p = x.inputs.added[i];
				if (!_inputMap.hasOwnProperty(p.id)) _inputMap[p.id] = new _InputProxy(p.id,
					p.name, p.manufacturer, p.version);
				_inputMap[p.id].reconnect()
			}
			for (i = 0; i < x.outputs.added.length; i++) {
				p = x.outputs.added[i];
				if (!_outputMap.hasOwnProperty(p.id)) _outputMap[p.id] = new _OutputProxy(
					p.id, p.name, p.manufacturer, p.version);
				_outputMap[p.id].reconnect()
			}
			for (i = 0; i < x.inputs.removed.length; i++) {
				p = x.inputs.removed[i];
				if (_inputMap.hasOwnProperty(p.id)) {
					a = [];
					for (k = 0; k < _wma.length; k++) a.push([_wma[k].inputs.get(p.id), _wma[
						k]]);
					_inputMap[p.id].disconnect();
					for (k = 0; k < a.length; k++) _statechange(a[k][0], a[k][1]);
				}
			}
			for (i = 0; i < x.outputs.removed.length; i++) {
				p = x.outputs.removed[i];
				if (_outputMap.hasOwnProperty(p.id)) {
					a = [];
					for (k = 0; k < _wma.length; k++) a.push([_wma[k].outputs.get(p.id), _wma[
						k]]);
					_outputMap[p.id].disconnect();
					for (k = 0; k < a.length; k++) _statechange(a[k][0], a[k][1]);
				}
			}
		}

		function MIDIAccess(sysex) {
			var _inputs = {};
			var _outputs = {};
			var _onstatechange = null;
			var self = this;
			this.sysexEnabled = sysex;
			this.inputs = new MIDIInputMap(self, _inputs);
			this.outputs = new MIDIOutputMap(self, _outputs);
			try {
				Object.defineProperty(this, 'onstatechange', {
					get: function() {
						return _onstatechange
					},
					set: function(f) {
						_onstatechange = _func(f) ? f : null
					},
					enumerable: !0
				})
			} catch (e) {
				this.onstatechange = null
			}
			try {
				Object.freeze(this)
			} catch (e) {}
			var i;
			var p;
			var info = _jzz._info;
			for (i = 0; i < info.inputs.length; i++) {
				p = info.inputs[i];
				if (!_inputMap.hasOwnProperty(p.id)) _inputMap[p.id] = new _InputProxy(p.id,
					p.name, p.manufacturer, p.version);
			}
			for (i = 0; i < info.outputs.length; i++) {
				p = info.outputs[i];
				if (!_outputMap.hasOwnProperty(p.id)) _outputMap[p.id] = new _OutputProxy(
					p.id, p.name, p.manufacturer, p.version);
			}
			if (!_wma.length) JZZ().onChange(_wm_watch);
			_wma.push(this)
		}
		JZZ.requestMIDIAccess = function(opt) {
			return new Promise(function(resolve, reject) {
				JZZ.JZZ(opt).or(function() {}).and(function() {
					var sysex = !!(opt && opt.sysex);
					if (sysex && !this.info().sysex) reject(new DOMException(
						'SecurityError', 'Sysex is not allowed', 18));
					else {
						var wma = new MIDIAccess(sysex);
						resolve(wma)
					}
				})
			})
		};
		if (typeof navigator !== 'undefined' && !navigator.requestMIDIAccess)
			navigator.requestMIDIAccess = JZZ.requestMIDIAccess;
		JZZ.close = function() {
			if (_engine._close) _engine._close();
		};
		return JZZ
	}

	function _tiny_synth_sakusei() {
		if (!JZZ) return;
		if (!JZZ.synth) JZZ.synth = {};
		if (JZZ.synth.Tiny) return;
		var _version = '1.4.3';

		function WebAudioTinySynth(opt) {
			this.__proto__ = this.sy = {
				is: "webaudio-tinysynth",
				properties: {
					masterVol: {
						type: Number,
						value: 0.5,
						observer: "setMasterVol"
					},
					reverbLev: {
						type: Number,
						value: 0.3,
						observer: "setReverbLev"
					},
					quality: {
						type: Number,
						value: 1,
						observer: "setQuality"
					},
					debug: {
						type: Number,
						value: 0
					},
					src: {
						type: String,
						value: null,
						observer: "loadMIDIUrl"
					},
					loop: {
						type: Number,
						value: 0
					},
					tsmode: {
						type: Number,
						value: 0
					},
					voices: {
						type: Number,
						value: 64
					},
					useReverb: {
						type: Number,
						value: 1
					}
				},
				program: [],
				drummap: [],
				program1: [
					[{
						w: "sine",
						v: .4,
						d: 0.7,
						r: 0.1
					}, {
						w: "triangle",
						v: 3,
						d: 0.7,
						s: 0.1,
						g: 1,
						a: 0.01,
						k: -1.2
					}],
					[{
						w: "triangle",
						v: 0.4,
						d: 0.7,
						r: 0.1
					}, {
						w: "triangle",
						v: 4,
						t: 3,
						d: 0.4,
						s: 0.1,
						g: 1,
						k: -1,
						a: 0.01
					}],
					[{
						w: "sine",
						d: 0.7,
						r: 0.1
					}, {
						w: "triangle",
						v: 4,
						f: 2,
						d: 0.5,
						s: 0.5,
						g: 1,
						k: -1
					}],
					[{
						w: "sine",
						d: 0.7,
						v: 0.2
					}, {
						w: "triangle",
						v: 4,
						t: 3,
						f: 2,
						d: 0.3,
						g: 1,
						k: -1,
						a: 0.01,
						s: 0.5
					}],
					[{
						w: "sine",
						v: 0.35,
						d: 0.7
					}, {
						w: "sine",
						v: 3,
						t: 7,
						f: 1,
						d: 1,
						s: 1,
						g: 1,
						k: -.7
					}],
					[{
						w: "sine",
						v: 0.35,
						d: 0.7
					}, {
						w: "sine",
						v: 8,
						t: 7,
						f: 1,
						d: 0.5,
						s: 1,
						g: 1,
						k: -.7
					}],
					[{
						w: "sawtooth",
						v: 0.34,
						d: 2
					}, {
						w: "sine",
						v: 8,
						f: 0.1,
						d: 2,
						s: 1,
						r: 2,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.34,
						d: 1.5
					}, {
						w: "square",
						v: 6,
						f: 0.1,
						d: 1.5,
						s: 0.5,
						r: 2,
						g: 1
					}],
					[{
						w: "sine",
						d: 0.3,
						r: 0.3
					}, {
						w: "sine",
						v: 7,
						t: 11,
						d: 0.03,
						g: 1
					}],
					[{
						w: "sine",
						d: 0.3,
						r: 0.3
					}, {
						w: "sine",
						v: 11,
						t: 6,
						d: 0.2,
						s: 0.4,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.2,
						d: 0.3,
						r: 0.3
					}, {
						w: "sine",
						v: 11,
						t: 5,
						d: 0.1,
						s: 0.4,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.2,
						d: 0.6,
						r: 0.6
					}, {
						w: "triangle",
						v: 11,
						t: 5,
						f: 1,
						s: 0.5,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						d: 0.2,
						r: 0.2
					}, {
						w: "sine",
						v: 6,
						t: 5,
						d: 0.02,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						d: 0.2,
						r: 0.2
					}, {
						w: "sine",
						v: 7,
						t: 11,
						d: 0.03,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.2,
						d: 1,
						r: 1
					}, {
						w: "sine",
						v: 11,
						t: 3.5,
						d: 1,
						r: 1,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.2,
						d: 0.5,
						r: 0.2
					}, {
						w: "sine",
						v: 6,
						t: 2.5,
						d: 0.2,
						s: 0.1,
						r: 0.2,
						g: 1
					}],
					[{
						w: "w9999",
						v: 0.22,
						s: 0.9
					}, {
						w: "w9999",
						v: 0.22,
						t: 2,
						f: 2,
						s: 0.9
					}],
					[{
						w: "w9999",
						v: 0.2,
						s: 1
					}, {
						w: "sine",
						v: 11,
						t: 6,
						f: 2,
						s: 0.1,
						g: 1,
						h: 0.006,
						r: 0.002,
						d: 0.002
					}, {
						w: "w9999",
						v: 0.2,
						t: 2,
						f: 1,
						h: 0,
						s: 1
					}],
					[{
						w: "w9999",
						v: 0.2,
						d: 0.1,
						s: 0.9
					}, {
						w: "w9999",
						v: 0.25,
						t: 4,
						f: 2,
						s: 0.5
					}],
					[{
						w: "w9999",
						v: 0.3,
						a: 0.04,
						s: 0.9
					}, {
						w: "w9999",
						v: 0.2,
						t: 8,
						f: 2,
						a: 0.04,
						s: 0.9
					}],
					[{
						w: "sine",
						v: 0.2,
						a: 0.02,
						d: 0.05,
						s: 1
					}, {
						w: "sine",
						v: 6,
						t: 3,
						f: 1,
						a: 0.02,
						d: 0.05,
						s: 1,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.2,
						a: 0.02,
						d: 0.05,
						s: 0.8
					}, {
						w: "square",
						v: 7,
						t: 3,
						f: 1,
						d: 0.05,
						s: 1.5,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 0.2,
						s: 0.5
					}, {
						w: "square",
						v: 1,
						d: 0.03,
						s: 2,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 0.1,
						s: 0.8
					}, {
						w: "square",
						v: 1,
						a: 0.3,
						d: 0.1,
						s: 2,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						d: 0.5,
						f: 1
					}, {
						w: "triangle",
						v: 5,
						t: 3,
						f: -1,
						d: 1,
						s: 0.1,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.4,
						d: 0.6,
						f: 1
					}, {
						w: "triangle",
						v: 12,
						t: 3,
						d: 0.6,
						s: 0.1,
						g: 1,
						f: -1
					}],
					[{
						w: "triangle",
						v: 0.3,
						d: 1,
						f: 1
					}, {
						w: "triangle",
						v: 6,
						f: -1,
						d: 0.4,
						s: 0.5,
						g: 1,
						t: 3
					}],
					[{
						w: "sine",
						v: 0.3,
						d: 1,
						f: -1
					}, {
						w: "triangle",
						v: 11,
						f: 1,
						d: 0.4,
						s: 0.5,
						g: 1,
						t: 3
					}],
					[{
						w: "sine",
						v: 0.4,
						d: 0.1,
						r: 0.01
					}, {
						w: "sine",
						v: 7,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.4,
						d: 1,
						f: 1
					}, {
						w: "square",
						v: 4,
						f: -1,
						d: 1,
						s: 0.7,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.35,
						d: 1,
						f: 1
					}, {
						w: "square",
						v: 7,
						f: -1,
						d: 0.3,
						s: 0.5,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.2,
						t: 1.5,
						a: 0.005,
						h: 0.2,
						d: 0.6
					}, {
						w: "sine",
						v: 11,
						t: 5,
						f: 2,
						d: 1,
						s: 0.5,
						g: 1
					}],
					[{
						w: "sine",
						d: 0.3
					}, {
						w: "sine",
						v: 4,
						t: 3,
						d: 1,
						s: 1,
						g: 1
					}],
					[{
						w: "sine",
						d: 0.3
					}, {
						w: "sine",
						v: 4,
						t: 3,
						d: 1,
						s: 1,
						g: 1
					}],
					[{
						w: "w9999",
						d: 0.3,
						v: 0.7,
						s: 0.5
					}, {
						w: "sawtooth",
						v: 1.2,
						d: 0.02,
						s: 0.5,
						g: 1,
						h: 0,
						r: 0.02
					}],
					[{
						w: "sine",
						d: 0.3
					}, {
						w: "sine",
						v: 4,
						t: 3,
						d: 1,
						s: 1,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						t: 2,
						d: 1
					}, {
						w: "triangle",
						v: 15,
						t: 2.5,
						d: 0.04,
						s: 0.1,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						t: 2,
						d: 1
					}, {
						w: "triangle",
						v: 15,
						t: 2.5,
						d: 0.04,
						s: 0.1,
						g: 1
					}],
					[{
						w: "triangle",
						d: 0.7
					}, {
						w: "square",
						v: 0.4,
						t: 0.5,
						f: 1,
						d: 0.2,
						s: 10,
						g: 1
					}],
					[{
						w: "triangle",
						d: 0.7
					}, {
						w: "square",
						v: 0.4,
						t: 0.5,
						f: 1,
						d: 0.2,
						s: 10,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.4,
						a: 0.1,
						d: 11
					}, {
						w: "sine",
						v: 5,
						d: 11,
						s: 0.2,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.4,
						a: 0.1,
						d: 11
					}, {
						w: "sine",
						v: 5,
						d: 11,
						s: 0.2,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.4,
						a: 0.1,
						d: 11
					}, {
						w: "sine",
						v: 5,
						t: 0.5,
						d: 11,
						s: 0.2,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.4,
						a: 0.1,
						d: 11
					}, {
						w: "sine",
						v: 5,
						t: 0.5,
						d: 11,
						s: 0.2,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.4,
						a: 0.1,
						d: 11
					}, {
						w: "sine",
						v: 6,
						f: 2.5,
						d: 0.05,
						s: 1.1,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						d: 0.1,
						r: 0.1
					}, {
						w: "square",
						v: 4,
						t: 3,
						d: 1,
						s: 0.2,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						d: 0.5,
						r: 0.5
					}, {
						w: "sine",
						v: 7,
						t: 2,
						f: 2,
						d: 1,
						r: 1,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.6,
						h: 0.03,
						d: 0.3,
						r: 0.3,
						t: 0.5
					}, {
						w: "n0",
						v: 8,
						t: 1.5,
						d: 0.08,
						r: 0.08,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.3,
						a: 0.03,
						s: 0.5
					}, {
						w: "sawtooth",
						v: 0.2,
						t: 2,
						f: 2,
						d: 1,
						s: 2
					}],
					[{
						w: "sawtooth",
						v: 0.3,
						f: -2,
						a: 0.03,
						s: 0.5
					}, {
						w: "sawtooth",
						v: 0.2,
						t: 2,
						f: 2,
						d: 1,
						s: 2
					}],
					[{
						w: "sawtooth",
						v: 0.2,
						a: 0.02,
						s: 1
					}, {
						w: "sawtooth",
						v: 0.2,
						t: 2,
						f: 2,
						a: 1,
						d: 1,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: 0.2,
						a: 0.02,
						s: 1
					}, {
						w: "sawtooth",
						v: 0.2,
						f: 2,
						a: 0.02,
						d: 1,
						s: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						a: 0.03,
						s: 1
					}, {
						w: "sine",
						v: 3,
						t: 5,
						f: 1,
						d: 1,
						s: 1,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.4,
						a: 0.03,
						s: 0.9
					}, {
						w: "sine",
						v: 1,
						t: 2,
						f: 3,
						d: 0.03,
						s: 0.2,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.6,
						a: 0.05,
						s: 0.5
					}, {
						w: "sine",
						v: 1,
						f: 0.8,
						d: 0.2,
						s: 0.2,
						g: 1
					}],
					[{
						w: "square",
						v: 0.15,
						a: 0.01,
						d: 0.2,
						r: 0.2,
						t: 0.5,
						h: 0.03
					}, {
						w: "square",
						v: 4,
						f: 0.5,
						d: 0.2,
						r: 11,
						a: 0.01,
						g: 1,
						h: 0.02
					}, {
						w: "square",
						v: 0.15,
						t: 4,
						f: 1,
						a: 0.02,
						d: 0.15,
						r: 0.15,
						h: 0.03
					}, {
						g: 3,
						w: "square",
						v: 4,
						f: -0.5,
						a: 0.01,
						h: 0.02,
						d: 0.15,
						r: 11
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.01,
						d: 1,
						s: 0.6,
						r: 0.04
					}, {
						w: "sine",
						v: 1,
						d: 0.1,
						s: 4,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 1,
						s: 0.5,
						r: 0.08
					}, {
						w: "sine",
						v: 1,
						d: 0.1,
						s: 4,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.04,
						d: 1,
						s: 0.4,
						r: 0.08
					}, {
						w: "sine",
						v: 1,
						d: 0.1,
						s: 4,
						g: 1
					}],
					[{
						w: "square",
						v: 0.15,
						a: 0.04,
						s: 1
					}, {
						w: "sine",
						v: 2,
						d: 0.1,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 1,
						s: 0.5,
						r: 0.08
					}, {
						w: "sine",
						v: 1,
						d: 0.1,
						s: 4,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 1,
						s: 0.6,
						r: 0.08
					}, {
						w: "sine",
						v: 1,
						f: 0.2,
						d: 0.1,
						s: 4,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 0.5,
						s: 0.7,
						r: 0.08
					}, {
						w: "sine",
						v: 1,
						d: 0.1,
						s: 4,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 1,
						s: 0.5,
						r: 0.08
					}, {
						w: "sine",
						v: 1,
						d: 0.1,
						s: 4,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 2,
						s: 0.6
					}, {
						w: "sine",
						v: 2,
						d: 1,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 2,
						s: 0.6
					}, {
						w: "sine",
						v: 2,
						d: 1,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 1,
						s: 0.6
					}, {
						w: "sine",
						v: 2,
						d: 1,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						d: 1,
						s: 0.6
					}, {
						w: "sine",
						v: 2,
						d: 1,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.4,
						a: 0.02,
						d: 0.7,
						s: 0.5
					}, {
						w: "square",
						v: 5,
						t: 2,
						d: 0.2,
						s: 0.5,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						a: 0.05,
						d: 0.2,
						s: 0.8
					}, {
						w: "sawtooth",
						v: 6,
						f: 0.1,
						d: 0.1,
						s: 0.3,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						a: 0.03,
						d: 0.2,
						s: 0.4
					}, {
						w: "square",
						v: 7,
						f: 0.2,
						d: 1,
						s: 0.1,
						g: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.05,
						d: 0.1,
						s: 0.8
					}, {
						w: "square",
						v: 4,
						d: 0.1,
						s: 1.1,
						g: 1
					}],
					[{
						w: "sine",
						a: 0.02,
						d: 2
					}, {
						w: "sine",
						v: 6,
						t: 2,
						d: 0.04,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.7,
						a: 0.03,
						d: 0.4,
						s: 0.4
					}, {
						w: "sine",
						v: 4,
						t: 2,
						f: 0.2,
						d: 0.4,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.7,
						a: 0.02,
						d: 0.4,
						s: 0.6
					}, {
						w: "sine",
						v: 3,
						t: 2,
						d: 0,
						s: 1,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.4,
						a: 0.06,
						d: 0.3,
						s: 0.3
					}, {
						w: "sine",
						v: 7,
						t: 2,
						d: 0.2,
						s: 0.2,
						g: 1
					}],
					[{
						w: "sine",
						a: 0.02,
						d: 0.3,
						s: 0.3
					}, {
						w: "sawtooth",
						v: 3,
						t: 2,
						d: 0.3,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.4,
						a: 0.02,
						d: 2,
						s: 0.1
					}, {
						w: "sawtooth",
						v: 8,
						t: 2,
						f: 1,
						d: 0.5,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.7,
						a: 0.03,
						d: 0.5,
						s: 0.3
					}, {
						w: "sine",
						v: 0.003,
						t: 0,
						f: 4,
						d: 0.1,
						s: 0.002,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.7,
						a: 0.02,
						d: 2
					}, {
						w: "sine",
						v: 1,
						t: 2,
						f: 1,
						d: 0.02,
						g: 1
					}],
					[{
						w: "square",
						v: 0.3,
						d: 1,
						s: 0.5
					}, {
						w: "square",
						v: 1,
						f: 0.2,
						d: 1,
						s: 0.5,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.3,
						d: 2,
						s: 0.5
					}, {
						w: "square",
						v: 2,
						f: 0.1,
						s: 0.5,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.5,
						a: 0.05,
						d: 2,
						s: 0.6
					}, {
						w: "sine",
						v: 4,
						t: 2,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						a: 0.01,
						d: 2,
						s: 0.3
					}, {
						w: "sine",
						v: 22,
						t: 2,
						f: 1,
						d: 0.03,
						s: 0.2,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.3,
						d: 1,
						s: 0.5
					}, {
						w: "sine",
						v: 11,
						t: 11,
						a: 0.2,
						d: 0.05,
						s: 0.3,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						a: 0.06,
						d: 1,
						s: 0.5
					}, {
						w: "sine",
						v: 7,
						f: 1,
						d: 1,
						s: 0.2,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.3,
						a: 0.03,
						d: 0.7,
						s: 0.3,
						r: 0.2
					}, {
						w: "sawtooth",
						v: 0.3,
						t: 0.75,
						d: 0.7,
						a: 0.1,
						s: 0.3,
						r: 0.2
					}],
					[{
						w: "triangle",
						v: 0.3,
						a: 0.01,
						d: 0.7,
						s: 0.5
					}, {
						w: "square",
						v: 5,
						t: 0.5,
						d: 0.7,
						s: 0.5,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						a: 0.02,
						d: 0.3,
						s: 0.3,
						r: 0.3
					}, {
						w: "square",
						v: 3,
						t: 4,
						f: 1,
						a: 0.02,
						d: 0.1,
						s: 1,
						g: 1
					}, {
						w: "triangle",
						v: 0.08,
						t: 0.5,
						a: 0.1,
						h: 0,
						d: 0.1,
						s: 0.5,
						r: 0.1,
						b: 0,
						c: 0
					}],
					[{
						w: "sine",
						v: 0.3,
						a: 0.05,
						d: 1,
						s: 0.7,
						r: 0.3
					}, {
						w: "sine",
						v: 2,
						f: 1,
						d: 0.3,
						s: 1,
						g: 1
					}],
					[{
						w: "square",
						v: 0.3,
						a: 0.03,
						d: 0.5,
						s: 0.3,
						r: 0.1
					}, {
						w: "square",
						v: 4,
						f: 1,
						a: 0.03,
						d: 0.1,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						a: 0.08,
						d: 1,
						s: 0.3,
						r: 0.1
					}, {
						w: "square",
						v: 2,
						f: 1,
						d: 0.3,
						s: 0.3,
						g: 1,
						t: 4,
						a: 0.08
					}],
					[{
						w: "sine",
						v: 0.3,
						a: 0.05,
						d: 1,
						s: 0.3,
						r: 0.1
					}, {
						w: "sine",
						v: 0.1,
						t: 2.001,
						f: 1,
						d: 1,
						s: 50,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						a: 0.03,
						d: 0.7,
						s: 0.3,
						r: 0.2
					}, {
						w: "sine",
						v: 12,
						t: 7,
						f: 1,
						d: 0.5,
						s: 1.7,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						a: 0.05,
						d: 1,
						s: 0.3,
						r: 0.1
					}, {
						w: "sawtooth",
						v: 22,
						t: 6,
						d: 0.06,
						s: 0.3,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						a: 0.05,
						d: 11,
						r: 0.3
					}, {
						w: "triangle",
						v: 1,
						d: 1,
						s: 8,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.3,
						d: 4,
						s: 0.8,
						r: 0.1
					}, {
						w: "square",
						v: 1,
						t: 2,
						f: 8,
						a: 1,
						d: 1,
						s: 1,
						r: 0.1,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						d: 1,
						s: 0.5,
						t: 0.8,
						a: 0.2,
						p: 1.25,
						q: 0.2
					}, {
						w: "sawtooth",
						v: 0.2,
						a: 0.2,
						d: 0.3,
						s: 1,
						t: 1.2,
						p: 1.25,
						q: 0.2
					}],
					[{
						w: "sine",
						v: 0.3,
						d: 1,
						s: 0.3
					}, {
						w: "square",
						v: 22,
						t: 11,
						d: 0.5,
						s: 0.1,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.3,
						a: 0.04,
						d: 1,
						s: 0.8,
						r: 0.1
					}, {
						w: "square",
						v: 1,
						t: 0.5,
						d: 1,
						s: 2,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.3,
						d: 1,
						s: 0.3
					}, {
						w: "sine",
						v: 22,
						t: 6,
						d: 0.6,
						s: 0.05,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.6,
						a: 0.1,
						d: 0.05,
						s: 0.4
					}, {
						w: "sine",
						v: 5,
						t: 5,
						f: 1,
						d: 0.05,
						s: 0.3,
						g: 1
					}],
					[{
						w: "sine",
						a: 0.1,
						d: 0.05,
						s: 0.4,
						v: 0.8
					}, {
						w: "sine",
						v: 5,
						t: 5,
						f: 1,
						d: 0.05,
						s: 0.3,
						g: 1
					}],
					[{
						w: "square",
						v: 0.3,
						a: 0.1,
						d: 0.1,
						s: 0.4
					}, {
						w: "square",
						v: 1,
						f: 1,
						d: 0.3,
						s: 0.1,
						g: 1
					}],
					[{
						w: "sawtooth",
						v: 0.3,
						d: 0.5,
						r: 0.5
					}, {
						w: "sawtooth",
						v: 11,
						t: 5,
						d: 0.05,
						g: 1
					}],
					[{
						w: "square",
						v: 0.3,
						d: 0.2,
						r: 0.2
					}, {
						w: "square",
						v: 7,
						t: 3,
						d: 0.05,
						g: 1
					}],
					[{
						w: "triangle",
						d: 0.2,
						r: 0.2
					}, {
						w: "square",
						v: 9,
						t: 3,
						d: 0.1,
						r: 0.1,
						g: 1
					}],
					[{
						w: "triangle",
						d: 0.3,
						r: 0.3
					}, {
						w: "square",
						v: 6,
						t: 3,
						d: 1,
						r: 1,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.4,
						d: 0.2,
						r: 0.2
					}, {
						w: "square",
						v: 22,
						t: 12,
						d: 0.1,
						r: 0.1,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.25,
						a: 0.02,
						d: 0.05,
						s: 0.8
					}, {
						w: "square",
						v: 1,
						t: 2,
						d: 0.03,
						s: 11,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.3,
						a: 0.05,
						d: 11
					}, {
						w: "square",
						v: 7,
						t: 3,
						f: 1,
						s: 0.7,
						g: 1
					}],
					[{
						w: "square",
						v: 0.3,
						a: 0.05,
						d: 0.1,
						s: 0.8
					}, {
						w: "square",
						v: 4,
						d: 0.1,
						s: 1.1,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.4,
						d: 0.3,
						r: 0.3
					}, {
						w: "sine",
						v: 7,
						t: 9,
						d: 0.1,
						r: 0.1,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.7,
						d: 0.1,
						r: 0.1
					}, {
						w: "sine",
						v: 22,
						t: 7,
						d: 0.05,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.6,
						d: 0.15,
						r: 0.15
					}, {
						w: "square",
						v: 11,
						t: 3.2,
						d: 0.1,
						r: 0.1,
						g: 1
					}],
					[{
						w: "sine",
						v: 0.8,
						d: 0.07,
						r: 0.07
					}, {
						w: "square",
						v: 11,
						t: 7,
						r: 0.01,
						g: 1
					}],
					[{
						w: "triangle",
						v: 0.7,
						t: 0.5,
						d: 0.2,
						r: 0.2,
						p: 0.95
					}, {
						w: "n0",
						v: 9,
						g: 1,
						d: 0.2,
						r: 0.2
					}],
					[{
						w: "sine",
						v: 0.7,
						d: 0.1,
						r: 0.1,
						p: 0.9
					}, {
						w: "square",
						v: 14,
						t: 2,
						d: 0.005,
						r: 0.005,
						g: 1
					}],
					[{
						w: "square",
						d: 0.15,
						r: 0.15,
						p: 0.5
					}, {
						w: "square",
						v: 4,
						t: 5,
						d: 0.001,
						r: 0.001,
						g: 1
					}],
					[{
						w: "n1",
						v: 0.3,
						a: 1,
						s: 1,
						d: 0.15,
						r: 0,
						t: 0.5
					}],
					[{
						w: "sine",
						t: 12.5,
						d: 0,
						r: 0,
						p: 0.5,
						v: 0.3,
						h: 0.2,
						q: 0.5
					}, {
						g: 1,
						w: "sine",
						v: 1,
						t: 2,
						d: 0,
						r: 0,
						s: 1
					}, {
						g: 1,
						w: "n0",
						v: 0.2,
						t: 2,
						a: 0.6,
						h: 0,
						d: 0.1,
						r: 0.1,
						b: 0,
						c: 0
					}],
					[{
						w: "n0",
						v: 0.2,
						a: 0.05,
						h: 0.02,
						d: 0.02,
						r: 0.02
					}],
					[{
						w: "n0",
						v: 0.4,
						a: 1,
						d: 1,
						t: 0.25
					}],
					[{
						w: "sine",
						v: 0.3,
						a: 0.1,
						d: 1,
						s: 0.5
					}, {
						w: "sine",
						v: 4,
						t: 0,
						f: 1.5,
						d: 1,
						s: 1,
						r: 0.1,
						g: 1
					}, {
						g: 1,
						w: "sine",
						v: 4,
						t: 0,
						f: 2,
						a: 0.6,
						h: 0,
						d: 0.1,
						s: 1,
						r: 0.1,
						b: 0,
						c: 0
					}],
					[{
						w: "square",
						v: 0.3,
						t: 0.25,
						d: 11,
						s: 1
					}, {
						w: "square",
						v: 12,
						t: 0,
						f: 8,
						d: 1,
						s: 1,
						r: 11,
						g: 1
					}],
					[{
						w: "n0",
						v: 0.4,
						t: 0.5,
						a: 1,
						d: 11,
						s: 1,
						r: 0.5
					}, {
						w: "square",
						v: 1,
						t: 0,
						f: 14,
						d: 1,
						s: 1,
						r: 11,
						g: 1
					}],
					[{
						w: "sine",
						t: 0,
						f: 1221,
						a: 0.2,
						d: 1,
						r: 0.25,
						s: 1
					}, {
						g: 1,
						w: "n0",
						v: 3,
						t: 0.5,
						d: 1,
						s: 1,
						r: 1
					}],
					[{
						w: "sine",
						d: 0.4,
						r: 0.4,
						p: 0.1,
						t: 2.5,
						v: 1
					}, {
						w: "n0",
						v: 12,
						t: 2,
						d: 1,
						r: 1,
						g: 1
					}]
				],
				program0: [
					[{
						w: "triangle",
						v: .5,
						d: .7
					}],
					[{
						w: "triangle",
						v: .5,
						d: .7
					}],
					[{
						w: "triangle",
						v: .5,
						d: .7
					}],
					[{
						w: "triangle",
						v: .5,
						d: .7
					}],
					[{
						w: "triangle",
						v: .5,
						d: .7
					}],
					[{
						w: "triangle",
						v: .5,
						d: .7
					}],
					[{
						w: "sawtooth",
						v: .3,
						d: .7
					}],
					[{
						w: "sawtooth",
						v: .3,
						d: .7
					}],
					[{
						w: "sine",
						v: .5,
						d: .3,
						r: .3
					}],
					[{
						w: "triangle",
						v: .5,
						d: .3,
						r: .3
					}],
					[{
						w: "square",
						v: .2,
						d: .3,
						r: .3
					}],
					[{
						w: "square",
						v: .2,
						d: .3,
						r: .3
					}],
					[{
						w: "sine",
						v: .5,
						d: .1,
						r: .1
					}],
					[{
						w: "sine",
						v: .5,
						d: .1,
						r: .1
					}],
					[{
						w: "square",
						v: .2,
						d: 1,
						r: 1
					}],
					[{
						w: "sawtooth",
						v: .3,
						d: .7,
						r: .7
					}],
					[{
						w: "sine",
						v: 0.5,
						a: 0.01,
						s: 1
					}],
					[{
						w: "sine",
						v: 0.7,
						d: 0.02,
						s: 0.7
					}],
					[{
						w: "square",
						v: .2,
						s: 1
					}],
					[{
						w: "triangle",
						v: .5,
						a: .01,
						s: 1
					}],
					[{
						w: "square",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						s: 1
					}],
					[{
						w: "square",
						v: 0.2,
						a: 0.02,
						s: 1
					}],
					[{
						w: "square",
						v: .2,
						a: .05,
						s: 1
					}],
					[{
						w: "triangle",
						v: .5,
						d: .5
					}],
					[{
						w: "square",
						v: .2,
						d: .6
					}],
					[{
						w: "square",
						v: .2,
						d: .6
					}],
					[{
						w: "triangle",
						v: .8,
						d: .6
					}],
					[{
						w: "triangle",
						v: .4,
						d: .05
					}],
					[{
						w: "square",
						v: .2,
						d: 1
					}],
					[{
						w: "square",
						v: .2,
						d: 1
					}],
					[{
						w: "sine",
						v: .4,
						d: .6
					}],
					[{
						w: "triangle",
						v: .7,
						d: .4
					}],
					[{
						w: "triangle",
						v: .7,
						d: .7
					}],
					[{
						w: "triangle",
						v: .7,
						d: .7
					}],
					[{
						w: "triangle",
						v: .7,
						d: .7
					}],
					[{
						w: "square",
						v: .3,
						d: .2
					}],
					[{
						w: "square",
						v: .3,
						d: .2
					}],
					[{
						w: "square",
						v: .3,
						d: .1,
						s: .2
					}],
					[{
						w: "sawtooth",
						v: .4,
						d: .1,
						s: .2
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: .3,
						d: .1
					}],
					[{
						w: "sawtooth",
						v: .3,
						d: .5,
						r: .5
					}],
					[{
						w: "triangle",
						v: .6,
						d: .1,
						r: .1,
						h: 0.03,
						p: 0.8
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						s: 1
					}],
					[{
						w: "triangle",
						v: .3,
						a: .03,
						s: 1
					}],
					[{
						w: "sine",
						v: .3,
						a: .03,
						s: 1
					}],
					[{
						w: "triangle",
						v: .3,
						a: .05,
						s: 1
					}],
					[{
						w: "sawtooth",
						v: .5,
						a: .01,
						d: .1
					}],
					[{
						w: "square",
						v: .3,
						a: .05,
						d: .2,
						s: .6
					}],
					[{
						w: "square",
						v: .3,
						a: .05,
						d: .2,
						s: .6
					}],
					[{
						w: "square",
						v: .3,
						a: .05,
						d: .2,
						s: .6
					}],
					[{
						w: "square",
						v: 0.2,
						a: .05,
						d: 0.01,
						s: 1
					}],
					[{
						w: "square",
						v: .3,
						a: .05,
						s: 1
					}],
					[{
						w: "square",
						v: .3,
						s: .7
					}],
					[{
						w: "square",
						v: .3,
						s: .7
					}],
					[{
						w: "square",
						v: .3,
						s: .7
					}],
					[{
						w: "square",
						v: .3,
						a: .02,
						d: 2
					}],
					[{
						w: "square",
						v: .3,
						a: .02,
						d: 2
					}],
					[{
						w: "square",
						v: .3,
						a: .03,
						d: 2
					}],
					[{
						w: "square",
						v: .3,
						a: .04,
						d: 2
					}],
					[{
						w: "square",
						v: .3,
						a: .02,
						d: 2
					}],
					[{
						w: "square",
						v: .3,
						a: .05,
						d: 2
					}],
					[{
						w: "square",
						v: .3,
						a: .03,
						d: 2
					}],
					[{
						w: "square",
						v: .3,
						a: .03,
						d: 2
					}],
					[{
						w: "sine",
						v: .7,
						a: .02,
						d: 2
					}],
					[{
						w: "sine",
						v: .7,
						a: .02,
						d: 2
					}],
					[{
						w: "sine",
						v: .7,
						a: .02,
						d: 2
					}],
					[{
						w: "sine",
						v: .7,
						a: .02,
						d: 2
					}],
					[{
						w: "sine",
						v: .7,
						a: .02,
						d: 2
					}],
					[{
						w: "sine",
						v: .7,
						a: .02,
						d: 2
					}],
					[{
						w: "sine",
						v: .7,
						a: .02,
						d: 2
					}],
					[{
						w: "sine",
						v: .7,
						a: .02,
						d: 2
					}],
					[{
						w: "square",
						v: .3,
						s: .7
					}],
					[{
						w: "sawtooth",
						v: .4,
						s: .7
					}],
					[{
						w: "triangle",
						v: .5,
						s: .7
					}],
					[{
						w: "sawtooth",
						v: .4,
						s: .7
					}],
					[{
						w: "sawtooth",
						v: .4,
						d: 12
					}],
					[{
						w: "sine",
						v: .4,
						a: .06,
						d: 12
					}],
					[{
						w: "sawtooth",
						v: .4,
						d: 12
					}],
					[{
						w: "sawtooth",
						v: .4,
						d: 12
					}],
					[{
						w: "sawtooth",
						v: .3,
						d: 12
					}],
					[{
						w: "triangle",
						v: .5,
						d: 12
					}],
					[{
						w: "square",
						v: .3,
						d: 12
					}],
					[{
						w: "triangle",
						v: .5,
						a: .08,
						d: 11
					}],
					[{
						w: "sawtooth",
						v: .5,
						a: .05,
						d: 11
					}],
					[{
						w: "sawtooth",
						v: .5,
						d: 11
					}],
					[{
						w: "triangle",
						v: .5,
						d: 11
					}],
					[{
						w: "triangle",
						v: .5,
						d: 11
					}],
					[{
						w: "triangle",
						v: .5,
						d: 11
					}],
					[{
						w: "triangle",
						v: .5,
						d: 11
					}],
					[{
						w: "square",
						v: .3,
						d: 11
					}],
					[{
						w: "sawtooth",
						v: 0.5,
						a: 0.04,
						d: 11
					}],
					[{
						w: "sawtooth",
						v: .5,
						d: 11
					}],
					[{
						w: "triangle",
						v: .5,
						a: .8,
						d: 11
					}],
					[{
						w: "triangle",
						v: .5,
						d: 11
					}],
					[{
						w: "square",
						v: .3,
						d: 11
					}],
					[{
						w: "sawtooth",
						v: .3,
						d: 1,
						r: 1
					}],
					[{
						w: "sawtooth",
						v: .5,
						d: .3
					}],
					[{
						w: "sawtooth",
						v: .5,
						d: .3,
						r: .3
					}],
					[{
						w: "sawtooth",
						v: .5,
						d: .3,
						r: .3
					}],
					[{
						w: "square",
						v: .3,
						d: .2,
						r: .2
					}],
					[{
						w: "square",
						v: .3,
						a: .02,
						d: 2
					}],
					[{
						w: "sawtooth",
						v: .2,
						a: .02,
						d: .7
					}],
					[{
						w: "triangle",
						v: .5,
						d: 1
					}],
					[{
						w: "sawtooth",
						v: .3,
						d: .3,
						r: .3
					}],
					[{
						w: "sine",
						v: .8,
						d: .1,
						r: .1
					}],
					[{
						w: "square",
						v: .2,
						d: .1,
						r: .1,
						p: 1.05
					}],
					[{
						w: "sine",
						v: .8,
						d: .05,
						r: .05
					}],
					[{
						w: "triangle",
						v: 0.5,
						d: 0.1,
						r: 0.1,
						p: 0.96
					}],
					[{
						w: "triangle",
						v: 0.5,
						d: 0.1,
						r: 0.1,
						p: 0.97
					}],
					[{
						w: "square",
						v: .3,
						d: .1,
						r: .1
					}],
					[{
						w: "n1",
						v: 0.3,
						a: 1,
						s: 1,
						d: 0.15,
						r: 0,
						t: 0.5
					}],
					[{
						w: "triangle",
						v: 0.5,
						d: 0.03,
						t: 0,
						f: 1332,
						r: 0.001,
						p: 1.1
					}],
					[{
						w: "n0",
						v: 0.2,
						t: 0.1,
						d: 0.02,
						a: 0.05,
						h: 0.02,
						r: 0.02
					}],
					[{
						w: "n0",
						v: 0.4,
						a: 1,
						d: 1,
						t: 0.25
					}],
					[{
						w: "sine",
						v: 0.3,
						a: 0.8,
						d: 1,
						t: 0,
						f: 1832
					}],
					[{
						w: "triangle",
						d: 0.5,
						t: 0,
						f: 444,
						s: 1
					}],
					[{
						w: "n0",
						v: 0.4,
						d: 1,
						t: 0,
						f: 22,
						s: 1
					}],
					[{
						w: "n0",
						v: 0.5,
						a: 0.2,
						d: 11,
						t: 0,
						f: 44
					}],
					[{
						w: "n0",
						v: 0.5,
						t: 0.25,
						d: 0.4,
						r: 0.4
					}]
				],
				drummap1: [
					[{
						w: "triangle",
						t: 0,
						f: 70,
						v: 1,
						d: 0.05,
						h: 0.03,
						p: 0.9,
						q: 0.1
					}, {
						w: "n0",
						g: 1,
						t: 6,
						v: 17,
						r: 0.01,
						h: 0,
						p: 0
					}],
					[{
						w: "triangle",
						t: 0,
						f: 88,
						v: 1,
						d: 0.05,
						h: 0.03,
						p: 0.5,
						q: 0.1
					}, {
						w: "n0",
						g: 1,
						t: 5,
						v: 42,
						r: 0.01,
						h: 0,
						p: 0
					}],
					[{
						w: "n0",
						f: 222,
						p: 0,
						t: 0,
						r: 0.01,
						h: 0
					}],
					[{
						w: "triangle",
						v: 0.3,
						f: 180,
						d: 0.05,
						t: 0,
						h: 0.03,
						p: 0.9,
						q: 0.1
					}, {
						w: "n0",
						v: 0.6,
						t: 0,
						f: 70,
						h: 0.02,
						r: 0.01,
						p: 0
					}, {
						g: 1,
						w: "square",
						v: 2,
						t: 0,
						f: 360,
						r: 0.01,
						b: 0,
						c: 0
					}],
					[{
						w: "square",
						f: 1150,
						v: 0.34,
						t: 0,
						r: 0.03,
						h: 0.025,
						d: 0.03
					}, {
						g: 1,
						w: "n0",
						t: 0,
						f: 13,
						h: 0.025,
						d: 0.1,
						s: 1,
						r: 0.1,
						v: 1
					}],
					[{
						w: "triangle",
						f: 200,
						v: 1,
						d: 0.06,
						t: 0,
						r: 0.06
					}, {
						w: "n0",
						g: 1,
						t: 0,
						f: 400,
						v: 12,
						r: 0.02,
						d: 0.02
					}],
					[{
						w: "triangle",
						f: 100,
						v: 0.9,
						d: 0.12,
						h: 0.02,
						p: 0.5,
						t: 0,
						r: 0.12
					}, {
						g: 1,
						w: "n0",
						v: 5,
						t: 0.4,
						h: 0.015,
						d: 0.005,
						r: 0.005
					}],
					[{
						w: "n1",
						f: 390,
						v: 0.25,
						r: 0.01,
						t: 0
					}],
					[{
						w: "triangle",
						f: 120,
						v: 0.9,
						d: 0.12,
						h: 0.02,
						p: 0.5,
						t: 0,
						r: 0.12
					}, {
						g: 1,
						w: "n0",
						v: 5,
						t: 0.5,
						h: 0.015,
						d: 0.005,
						r: 0.005
					}],
					[{
						w: "n1",
						v: 0.25,
						f: 390,
						r: 0.03,
						t: 0,
						h: 0.005,
						d: 0.03
					}],
					[{
						w: "triangle",
						f: 140,
						v: 0.9,
						d: 0.12,
						h: 0.02,
						p: 0.5,
						t: 0,
						r: 0.12
					}, {
						g: 1,
						w: "n0",
						v: 5,
						t: 0.3,
						h: 0.015,
						d: 0.005,
						r: 0.005
					}],
					[{
						w: "n1",
						v: 0.25,
						f: 390,
						t: 0,
						d: 0.2,
						r: 0.2
					}, {
						w: "n0",
						v: 0.3,
						t: 0,
						c: 0,
						f: 440,
						h: 0.005,
						d: 0.05
					}],
					[{
						w: "triangle",
						f: 155,
						v: 0.9,
						d: 0.12,
						h: 0.02,
						p: 0.5,
						t: 0,
						r: 0.12
					}, {
						g: 1,
						w: "n0",
						v: 5,
						t: 0.3,
						h: 0.015,
						d: 0.005,
						r: 0.005
					}],
					[{
						w: "triangle",
						f: 180,
						v: 0.9,
						d: 0.12,
						h: 0.02,
						p: 0.5,
						t: 0,
						r: 0.12
					}, {
						g: 1,
						w: "n0",
						v: 5,
						t: 0.3,
						h: 0.015,
						d: 0.005,
						r: 0.005
					}],
					[{
						w: "n1",
						v: 0.3,
						f: 1200,
						d: 0.2,
						r: 0.2,
						h: 0.05,
						t: 0
					}, {
						w: "n1",
						t: 0,
						v: 1,
						d: 0.1,
						r: 0.1,
						p: 1.2,
						f: 440
					}],
					[{
						w: "triangle",
						f: 220,
						v: 0.9,
						d: 0.12,
						h: 0.02,
						p: 0.5,
						t: 0,
						r: 0.12
					}, {
						g: 1,
						w: "n0",
						v: 5,
						t: 0.3,
						h: 0.015,
						d: 0.005,
						r: 0.005
					}],
					[{
						w: "n1",
						f: 500,
						v: 0.15,
						d: 0.4,
						r: 0.4,
						h: 0,
						t: 0
					}, {
						w: "n0",
						v: 0.1,
						t: 0,
						r: 0.01,
						f: 440
					}],
					[{
						w: "n1",
						v: 0.3,
						f: 800,
						d: 0.2,
						r: 0.2,
						h: 0.05,
						t: 0
					}, {
						w: "square",
						t: 0,
						v: 1,
						d: 0.1,
						r: 0.1,
						p: 0.1,
						f: 220,
						g: 1
					}],
					[{
						w: "sine",
						f: 1651,
						v: 0.15,
						d: 0.2,
						r: 0.2,
						h: 0,
						t: 0
					}, {
						w: "sawtooth",
						g: 1,
						t: 1.21,
						v: 7.2,
						d: 0.1,
						r: 11,
						h: 1
					}, {
						g: 1,
						w: "n0",
						v: 3.1,
						t: 0.152,
						d: 0.002,
						r: 0.002
					}], null, [{
						w: "n1",
						v: .3,
						f: 1200,
						d: 0.2,
						r: 0.2,
						h: 0.05,
						t: 0
					}, {
						w: "n1",
						t: 0,
						v: 1,
						d: 0.1,
						r: 0.1,
						p: 1.2,
						f: 440
					}], null, [{
						w: "n1",
						v: 0.3,
						f: 555,
						d: 0.25,
						r: 0.25,
						h: 0.05,
						t: 0
					}, {
						w: "n1",
						t: 0,
						v: 1,
						d: 0.1,
						r: 0.1,
						f: 440,
						a: 0.005,
						h: 0.02
					}],
					[{
						w: "sawtooth",
						f: 776,
						v: 0.2,
						d: 0.3,
						t: 0,
						r: 0.3
					}, {
						g: 1,
						w: "n0",
						v: 2,
						t: 0,
						f: 776,
						a: 0.005,
						h: 0.02,
						d: 0.1,
						s: 1,
						r: 0.1,
						c: 0
					}, {
						g: 11,
						w: "sine",
						v: 0.1,
						t: 0,
						f: 22,
						d: 0.3,
						r: 0.3,
						b: 0,
						c: 0
					}],
					[{
						w: "n1",
						f: 440,
						v: 0.15,
						d: 0.4,
						r: 0.4,
						h: 0,
						t: 0
					}, {
						w: "n0",
						v: 0.4,
						t: 0,
						r: 0.01,
						f: 440
					}], null, null, null, null, null, null, null, null, null, null, null,
					null, null, null, null, null, null, null, null, null, [{
						w: "sine",
						f: 1720,
						v: 0.3,
						d: 0.02,
						t: 0,
						r: 0.02
					}, {
						w: "square",
						g: 1,
						t: 0,
						f: 2876,
						v: 6,
						d: 0.2,
						s: 1,
						r: 0.2
					}],
					[{
						w: "sine",
						f: 1720,
						v: 0.3,
						d: 0.25,
						t: 0,
						r: 0.25
					}, {
						w: "square",
						g: 1,
						t: 0,
						f: 2876,
						v: 6,
						d: 0.2,
						s: 1,
						r: 0.2
					}]
				],
				drummap0: [
					[{
						w: "triangle",
						t: 0,
						f: 110,
						v: 1,
						d: 0.05,
						h: 0.02,
						p: 0.1
					}],
					[{
						w: "triangle",
						t: 0,
						f: 150,
						v: 0.8,
						d: 0.1,
						p: 0.1,
						h: 0.02,
						r: 0.01
					}],
					[{
						w: "n0",
						f: 392,
						v: 0.5,
						d: 0.01,
						p: 0,
						t: 0,
						r: 0.05
					}],
					[{
						w: "n0",
						f: 33,
						d: 0.05,
						t: 0
					}],
					[{
						w: "n0",
						f: 100,
						v: 0.7,
						d: 0.03,
						t: 0,
						r: 0.03,
						h: 0.02
					}],
					[{
						w: "n0",
						f: 44,
						v: 0.7,
						d: 0.02,
						p: 0.1,
						t: 0,
						h: 0.02
					}],
					[{
						w: "triangle",
						f: 240,
						v: 0.9,
						d: 0.1,
						h: 0.02,
						p: 0.1,
						t: 0
					}],
					[{
						w: "n0",
						f: 440,
						v: 0.2,
						r: 0.01,
						t: 0
					}],
					[{
						w: "triangle",
						f: 270,
						v: 0.9,
						d: 0.1,
						h: 0.02,
						p: 0.1,
						t: 0
					}],
					[{
						w: "n0",
						f: 440,
						v: 0.2,
						d: 0.04,
						r: 0.04,
						t: 0
					}],
					[{
						w: "triangle",
						f: 300,
						v: 0.9,
						d: 0.1,
						h: 0.02,
						p: 0.1,
						t: 0
					}],
					[{
						w: "n0",
						f: 440,
						v: 0.2,
						d: 0.1,
						r: 0.1,
						h: 0.02,
						t: 0
					}],
					[{
						w: "triangle",
						f: 320,
						v: 0.9,
						d: 0.1,
						h: 0.02,
						p: 0.1,
						t: 0
					}],
					[{
						w: "triangle",
						f: 360,
						v: 0.9,
						d: 0.1,
						h: 0.02,
						p: 0.1,
						t: 0
					}],
					[{
						w: "n0",
						f: 150,
						v: 0.2,
						d: 0.1,
						r: 0.1,
						h: 0.05,
						t: 0,
						p: 0.1
					}],
					[{
						w: "triangle",
						f: 400,
						v: 0.9,
						d: 0.1,
						h: 0.02,
						p: 0.1,
						t: 0
					}],
					[{
						w: "n0",
						f: 150,
						v: 0.2,
						d: 0.1,
						r: 0.01,
						h: 0.05,
						t: 0,
						p: 0.1
					}],
					[{
						w: "n0",
						f: 150,
						v: 0.2,
						d: 0.1,
						r: 0.01,
						h: 0.05,
						t: 0,
						p: 0.1
					}],
					[{
						w: "n0",
						f: 440,
						v: 0.3,
						d: 0.1,
						p: 0.9,
						t: 0,
						r: 0.1
					}],
					[{
						w: "n0",
						f: 200,
						v: 0.2,
						d: 0.05,
						p: 0.9,
						t: 0
					}],
					[{
						w: "n0",
						f: 440,
						v: 0.3,
						d: 0.12,
						p: 0.9,
						t: 0
					}],
					[{
						w: "sine",
						f: 800,
						v: 0.4,
						d: 0.06,
						t: 0
					}],
					[{
						w: "n0",
						f: 150,
						v: 0.2,
						d: 0.1,
						r: 0.01,
						h: 0.05,
						t: 0,
						p: 0.1
					}],
					[{
						w: "n0",
						f: 33,
						v: 0.3,
						d: 0.2,
						p: 0.9,
						t: 0
					}],
					[{
						w: "n0",
						f: 300,
						v: 0.3,
						d: 0.14,
						p: 0.9,
						t: 0
					}],
					[{
						w: "sine",
						f: 200,
						d: 0.06,
						t: 0
					}],
					[{
						w: "sine",
						f: 150,
						d: 0.06,
						t: 0
					}],
					[{
						w: "sine",
						f: 300,
						t: 0
					}],
					[{
						w: "sine",
						f: 300,
						d: 0.06,
						t: 0
					}],
					[{
						w: "sine",
						f: 250,
						d: 0.06,
						t: 0
					}],
					[{
						w: "square",
						f: 300,
						v: .3,
						d: .06,
						p: .8,
						t: 0
					}],
					[{
						w: "square",
						f: 260,
						v: .3,
						d: .06,
						p: .8,
						t: 0
					}],
					[{
						w: "sine",
						f: 850,
						v: .5,
						d: .07,
						t: 0
					}],
					[{
						w: "sine",
						f: 790,
						v: .5,
						d: .07,
						t: 0
					}],
					[{
						w: "n0",
						f: 440,
						v: 0.3,
						a: 0.05,
						t: 0
					}],
					[{
						w: "n0",
						f: 440,
						v: 0.3,
						a: 0.05,
						t: 0
					}],
					[{
						w: "triangle",
						f: 1800,
						v: 0.4,
						p: 0.9,
						t: 0,
						h: 0.03
					}],
					[{
						w: "triangle",
						f: 1800,
						v: 0.3,
						p: 0.9,
						t: 0,
						h: 0.13
					}],
					[{
						w: "n0",
						f: 330,
						v: 0.3,
						a: 0.02,
						t: 0,
						r: 0.01
					}],
					[{
						w: "n0",
						f: 330,
						v: 0.3,
						a: 0.02,
						t: 0,
						h: 0.04,
						r: 0.01
					}],
					[{
						w: "n0",
						f: 440,
						v: 0.3,
						t: 0
					}],
					[{
						w: "sine",
						f: 800,
						t: 0
					}],
					[{
						w: "sine",
						f: 700,
						t: 0
					}],
					[{
						w: "n0",
						f: 330,
						v: 0.3,
						t: 0
					}],
					[{
						w: "n0",
						f: 330,
						v: 0.3,
						t: 0,
						h: 0.1,
						r: 0.01,
						p: 0.7
					}],
					[{
						w: "sine",
						t: 0,
						f: 1200,
						v: 0.3,
						r: 0.01
					}],
					[{
						w: "sine",
						t: 0,
						f: 1200,
						v: 0.3,
						d: 0.2,
						r: 0.2
					}]
				],
				ready: function() {
					var i;
					this.pg = [];
					this.vol = [];
					this.ex = [];
					this.bend = [];
					this.rpnidx = [];
					this.brange = [];
					this.sustain = [];
					this.notetab = [];
					this.rhythm = [];
					this.masterTuningC = 0;
					this.masterTuningF = 0;
					this.tuningC = [];
					this.tuningF = [];
					this.scaleTuning = [];
					this.maxTick = 0, this.playTick = 0, this.playing = 0;
					this.releaseRatio = 3.5;
					for (var i = 0; i < 16; ++i) {
						this.pg[i] = 0;
						this.vol[i] = 3 * 100 * 100 / (127 * 127);
						this.bend[i] = 0;
						this.brange[i] = 0x100;
						this.tuningC[i] = 0;
						this.tuningF[i] = 0;
						this.scaleTuning[i] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
						this.rhythm[i] = 0
					}
					this.rhythm[9] = 1;
					this.preroll = 0.2;
					this.relcnt = 0;
					setInterval(function() {
						if (++this.relcnt >= 3) {
							this.relcnt = 0;
							for (var i = this.notetab.length - 1; i >= 0; --i) {
								var nt = this.notetab[i];
								if (this.actx.currentTime > nt.e) {
									this._pruneNote(nt);
									this.notetab.splice(i, 1)
								}
							}
						}
						if (this.playing && this.song.ev.length > 0) {
							var e = this.song.ev[this.playIndex];
							while (this.actx.currentTime + this.preroll > this.playTime) {
								if (e.m[0] == 0xff51) {
									this.song.tempo = e.m[1];
									this.tick2Time = 4 * 60 / this.song.tempo / this.song.timebase
								} else this.send(e.m, this.playTime);
								++this.playIndex;
								if (this.playIndex >= this.song.ev.length) {
									if (this.loop) {
										e = this.song.ev[this.playIndex = 0];
										this.playTick = e.t
									} else {
										this.playTick = this.maxTick;
										this.playing = 0;
										break
									}
								} else {
									e = this.song.ev[this.playIndex];
									this.playTime += (e.t - this.playTick) * this.tick2Time;
									this.playTick = e.t
								}
							}
						}
					}.bind(this), 60);
					this.isReady = 1
				},
				setMasterVol: function(v) {
					if (v != undefined)
						this.masterVol = v;
					if (this.out)
						this.out.gain.value = this.masterVol
				},
				setReverbLev: function(v) {
					if (v != undefined)
						this.reverbLev = v;
					var r = parseFloat(this.reverbLev);
					if (this.rev && !isNaN(r))
						this.rev.gain.value = r * 8
				},
				setLoop: function(f) {
					this.loop = f
				},
				setVoices: function(v) {
					this.voices = v
				},
				reset: function() {
					for (var i = 0; i < 16; ++i) {
						this.setProgram(i, 0);
						this.setBendRange(i, 0x100);
						this.setModulation(i, 0);
						this.setChVol(i, 100);
						this.setPan(i, 64);
						this.resetAllControllers(i);
						this.allSoundOff(i);
						this.rhythm[i] = 0;
						this.tuningC[i] = 0;
						this.tuningF[i] = 0;
						this.scaleTuning[i] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
					}
					this.masterTuningC = 0;
					this.masterTuningF = 0;
					this.rhythm[9] = 1
				},
				setQuality: function(q) {
					var i, k, n, p;
					if (q != undefined)
						this.quality = q;
					for (i = 0; i < 128; ++i)
						this.setTimbre(0, i, this.program0[i]);
					for (i = 0; i < this.drummap0.length; ++i)
						this.setTimbre(1, i + 35, this.drummap0[i]);
					if (this.quality) {
						for (i = 0; i < this.program1.length; ++i)
							this.setTimbre(0, i, this.program1[i]);
						for (i = 0; i < this.drummap.length; ++i) {
							if (this.drummap1[i])
								this.setTimbre(1, i + 35, this.drummap1[i]);
						}
					}
				},
				setTimbre: function(m, n, p) {
					var defp = {
						g: 0,
						w: "sine",
						t: 1,
						f: 0,
						v: 0.5,
						a: 0,
						h: 0.01,
						d: 0.01,
						s: 0,
						r: 0.05,
						p: 1,
						q: 1,
						k: 0
					};

					function filldef(p) {
						for (n = 0; n < p.length; ++n) {
							for (k in defp) {
								if (!p[n].hasOwnProperty(k) || typeof(p[n][k]) == "undefined")
									p[n][k] = defp[k]
							}
						}
						return p
					}
					if (m && n >= 35 && n <= 81)
						this.drummap[n - 35] = filldef(p);
					if (m == 0 && n >= 0 && n <= 127)
						this.program[n] = filldef(p);
				},
				_pruneNote: function(nt) {
					for (var k = nt.o.length - 1; k >= 0; --k) {
						if (nt.o[k].frequency) {
							nt.o[k].frequency.cancelScheduledValues(0)
						} else {
							nt.o[k].playbackRate.cancelScheduledValues(0)
						}
						nt.g[k].gain.cancelScheduledValues(0);
						nt.o[k].stop(0);
						if (nt.o[k].detune) {
							try {
								this.chmod[nt.ch].disconnect(nt.o[k].detune)
							} catch (c) {}
						}
						nt.g[k].gain.value = 0
					}
				},
				_limitVoices: function(ch, n) {
					this.notetab.sort(function(n1, n2) {
						if (n1.f != n2.f) return n1.f - n2.f;
						if (n1.e != n2.e) return n2.e - n1.e;
						return n2.t - n1.t
					});
					for (var i = this.notetab.length - 1; i >= 0; --i) {
						var nt = this.notetab[i];
						if (this.actx.currentTime > nt.e || i >= (this.voices - 1)) {
							this._pruneNote(nt);
							this.notetab.splice(i, 1)
						}
					}
				},
				_note: function(t, ch, n, v, p) {
					var out, sc, pn;
					var o = [],
						g = [],
						vp = [],
						fp = [],
						r = [];
					var f = 440 * Math.pow(2, (n - 69 + this.masterTuningC + this.tuningC[
						ch] + (this.masterTuningF + this.tuningF[ch] / 8192 + this.scaleTuning[
						ch][n % 12])) / 12);
					this._limitVoices(ch, n);
					for (var i = 0; i < p.length; ++i) {
						pn = p[i];
						var dt = t + pn.a + pn.h;
						if (pn.g == 0)
							out = this.chvol[ch], sc = v * v / 16384, fp[i] = f * pn.t + pn.f;
						else if (pn.g > 10)
							out = g[pn.g - 11].gain, sc = 1, fp[i] = fp[pn.g - 11] * pn.t + pn.f;
						else if (o[pn.g - 1].frequency)
							out = o[pn.g - 1].frequency, sc = fp[pn.g - 1], fp[i] = fp[pn.g - 1] *
							pn.t + pn.f;
						else out = o[pn.g - 1].playbackRate, sc = fp[pn.g - 1] / 440, fp[i] =
							fp[pn.g - 1] * pn.t + pn.f;
						switch (pn.w[0]) {
							case "n":
								o[i] = this.actx.createBufferSource();
								o[i].buffer = this.noiseBuf[pn.w];
								o[i].loop = !0;
								o[i].playbackRate.value = fp[i] / 440;
								if (pn.p != 1)
									this._setParamTarget(o[i].playbackRate, fp[i] / 440 * pn.p, t, pn.q);
								if (o[i].detune) {
									this.chmod[ch].connect(o[i].detune);
									o[i].detune.value = this.bend[ch]
								}
								break;
							default:
								o[i] = this.actx.createOscillator();
								o[i].frequency.value = fp[i];
								if (pn.p != 1)
									this._setParamTarget(o[i].frequency, fp[i] * pn.p, t, pn.q);
								if (pn.w[0] == "w")
									o[i].setPeriodicWave(this.wave[pn.w]);
								else o[i].type = pn.w;
								if (o[i].detune) {
									this.chmod[ch].connect(o[i].detune);
									o[i].detune.value = this.bend[ch]
								}
								break
						}
						g[i] = this.actx.createGain();
						r[i] = pn.r;
						o[i].connect(g[i]);
						g[i].connect(out);
						vp[i] = sc * pn.v;
						if (pn.k)
							vp[i] *= Math.pow(2, (n - 60) / 12 * pn.k);
						if (pn.a) {
							g[i].gain.value = 0;
							g[i].gain.setValueAtTime(0, t);
							g[i].gain.linearRampToValueAtTime(vp[i], t + pn.a)
						} else g[i].gain.setValueAtTime(vp[i], t);
						this._setParamTarget(g[i].gain, pn.s * vp[i], dt, pn.d);
						o[i].start(t);
						if (this.rhythm[ch]) {
							o[i].onended = function(a, b) {
								return function() {
									if (b) a.disconnect(b);
								}
							}(this.chmod[ch], o[i].detune);
							o[i].stop(t + p[0].d * this.releaseRatio)
						}
					}
					if (!this.rhythm[ch])
						this.notetab.push({
							t: t,
							e: 99999,
							ch: ch,
							n: n,
							o: o,
							g: g,
							t2: t + pn.a,
							v: vp,
							r: r,
							f: 0
						})
				},
				_setParamTarget: function(p, v, t, d) {
					if (d != 0)
						p.setTargetAtTime(v, t, d);
					else p.setValueAtTime(v, t)
				},
				_releaseNote: function(nt, t) {
					if (nt.ch != 9) {
						for (var k = nt.g.length - 1; k >= 0; --k) {
							nt.g[k].gain.cancelScheduledValues(t);
							if (t == nt.t2)
								nt.g[k].gain.setValueAtTime(nt.v[k], t);
							else if (t < nt.t2)
								nt.g[k].gain.setValueAtTime(nt.v[k] * (t - nt.t) / (nt.t2 - nt.t), t);
							this._setParamTarget(nt.g[k].gain, 0, t, nt.r[k])
						}
					}
					nt.e = t + nt.r[0] * this.releaseRatio;
					nt.f = 1
				},
				setModulation: function(ch, v, t) {
					this.chmod[ch].gain.setValueAtTime(v * 100 / 127, this._tsConv(t))
				},
				setChVol: function(ch, v, t) {
					this.vol[ch] = 3 * v * v / (127 * 127);
					this.chvol[ch].gain.setValueAtTime(this.vol[ch] * this.ex[ch], this._tsConv(
						t))
				},
				setPan: function(ch, v, t) {
					if (this.chpan[ch])
						this.chpan[ch].pan.setValueAtTime((v - 64) / 64, this._tsConv(t));
				},
				setExpression: function(ch, v, t) {
					this.ex[ch] = v * v / (127 * 127);
					this.chvol[ch].gain.setValueAtTime(this.vol[ch] * this.ex[ch], this._tsConv(
						t))
				},
				setSustain: function(ch, v, t) {
					this.sustain[ch] = v;
					t = this._tsConv(t);
					if (v < 64) {
						for (var i = this.notetab.length - 1; i >= 0; --i) {
							var nt = this.notetab[i];
							if (t >= nt.t && nt.ch == ch && nt.f == 1)
								this._releaseNote(nt, t);
						}
					}
				},
				allSoundOff: function(ch) {
					for (var i = this.notetab.length - 1; i >= 0; --i) {
						var nt = this.notetab[i];
						if (nt.ch == ch) {
							this._pruneNote(nt);
							this.notetab.splice(i, 1)
						}
					}
				},
				resetAllControllers: function(ch) {
					this.bend[ch] = 0;
					this.ex[ch] = 1.0;
					this.rpnidx[ch] = 0x3fff;
					this.sustain[ch] = 0;
					if (this.chvol[ch]) {
						this.chvol[ch].gain.value = this.vol[ch] * this.ex[ch];
						this.chmod[ch].gain.value = 0
					}
				},
				setBendRange: function(ch, v) {
					this.brange[ch] = v
				},
				setProgram: function(ch, v) {
					if (this.debug)
						console.log("Pg(" + ch + ")=" + v);
					this.pg[ch] = v
				},
				setBend: function(ch, v, t) {
					t = this._tsConv(t);
					var br = this.brange[ch] * 100 / 127;
					this.bend[ch] = (v - 8192) * br / 8192;
					for (var i = this.notetab.length - 1; i >= 0; --i) {
						var nt = this.notetab[i];
						if (nt.ch == ch) {
							for (var k = nt.o.length - 1; k >= 0; --k) {
								if (nt.o[k].frequency)
									if (nt.o[k].detune) nt.o[k].detune.setValueAtTime(this.bend[ch], t);
							}
						}
					}
				},
				noteOn: function(ch, n, v, t) {
					if (v == 0) {
						this.noteOff(ch, n, t);
						return
					}
					t = this._tsConv(t);
					if (this.rhythm[ch]) {
						if (n >= 35 && n <= 81)
							this._note(t, ch, n, v, this.drummap[n - 35]);
						return
					}
					this._note(t, ch, n, v, this.program[this.pg[ch]])
				},
				noteOff: function(ch, n, t) {
					if (this.rhythm[ch])
						return;
					t = this._tsConv(t);
					for (var i = this.notetab.length - 1; i >= 0; --i) {
						var nt = this.notetab[i];
						if (t >= nt.t && nt.ch == ch && nt.n == n && nt.f == 0) {
							nt.f = 1;
							if (this.sustain[ch] < 64)
								this._releaseNote(nt, t);
						}
					}
				},
				_tsConv: function(t) {
					if (t == undefined || t <= 0) {
						t = 0;
						if (this.actx)
							t = this.actx.currentTime
					} else {
						if (this.tsmode)
							t = t * .001 - this.tsdiff
					}
					return t
				},
				setTsMode: function(tsmode) {
					this.tsmode = tsmode
				},
				send: function(msg, t) {
					var ch = msg[0] & 0xf;
					var cmd = msg[0] & ~0xf;
					if (cmd < 0x80 || cmd >= 0x100)
						return;
					if (this.audioContext.state == "suspended") {
						this.audioContext.resume()
					}
					switch (cmd) {
						case 0xb0:
							switch (msg[1]) {
								case 1:
									this.setModulation(ch, msg[2], t);
									break;
								case 7:
									this.setChVol(ch, msg[2], t);
									break;
								case 10:
									this.setPan(ch, msg[2], t);
									break;
								case 11:
									this.setExpression(ch, msg[2], t);
									break;
								case 64:
									this.setSustain(ch, msg[2], t);
									break;
								case 98:
								case 99:
									this.rpnidx[ch] = 0x3fff;
									break;
								case 100:
									this.rpnidx[ch] = (this.rpnidx[ch] & 0x3f80) | msg[2];
									break;
								case 101:
									this.rpnidx[ch] = (this.rpnidx[ch] & 0x7f) | (msg[2] << 7);
									break;
								case 6:
									switch (this.rpnidx[ch]) {
										case 0:
											this.brange[ch] = (msg[2] << 7) + (this.brange[ch] & 0x7f);
											break;
										case 1:
											this.tuningF[ch] = (msg[2] << 7) + ((this.tuningF[ch] + 0x2000) &
												0x7f) - 0x2000;
											break;
										case 2:
											this.tuningC[ch] = msg[2] - 0x40;
											break
									}
									break;
								case 38:
									switch (this.rpnidx[ch]) {
										case 0:
											this.brange[ch] = (this.brange[ch] & 0x3f80) | msg[2];
											break;
										case 1:
											this.tuningF[ch] = (((this.tuningF[ch] + 0x2000) & 0x3f80) | msg[
												2]) - 0x2000;
											break;
										case 2:
											break
									}
									break;
								case 120:
								case 123:
								case 124:
								case 125:
								case 126:
								case 127:
									this.allSoundOff(ch);
									break;
								case 121:
									this.resetAllControllers(ch);
									break
							}
							break;
						case 0xc0:
							this.setProgram(ch, msg[1]);
							break;
						case 0xe0:
							this.setBend(ch, (msg[1] + (msg[2] << 7)), t);
							break;
						case 0x90:
							this.noteOn(ch, msg[1], msg[2], t);
							break;
						case 0x80:
							this.noteOff(ch, msg[1], t);
							break;
						case 0xf0:
							if (msg[0] == 0xff) {
								this.reset();
								break
							}
							if (msg[0] != 254 && this.debug) {
								var ds = [];
								for (var ii = 0; ii < msg.length; ++ii)
									ds.push(msg[ii].toString(16));
							}
							if (msg[0] == 0xf0) {
								if (msg[1] == 0x7f && msg[3] == 4) {
									if (msg[4] == 3 && msg.length >= 8) {
										this.masterTuningF = (msg[6] * 0x80 + msg[5] - 8192) / 8192
									}
									if (msg[4] == 4 && msg.length >= 8) {
										this.masterTuningC = msg[6] - 0x40
									}
								}
								if (msg[1] == 0x41 && msg[3] == 0x42 && msg[4] == 0x12 && msg[5] ==
									0x40) {
									if ((msg[6] & 0xf0) == 0x10 && msg.length == 11) {
										var c = [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15][msg[
											6] & 0xf];
										if (msg[7] == 0x15) {
											this.rhythm[c] = msg[8]
										} else if (msg[7] >= 0x40 && msg[7] <= 0x4b) {
											this.scaleTuning[c][msg[7] - 0x40] = (msg[8] - 0x40) / 100
										}
									} else if (msg[6] == 0) {
										if (msg[7] == 0 && msg.length == 14) {
											this.masterTuningF = (msg[8] * 0x1000 + msg[9] * 0x100 + msg[10] *
												0x10 + msg[11] - 0x400) / 1000
										} else if (msg[7] == 5 && msg.length == 11) {
											this.masterTuningC = msg[8] - 0x40
										}
									}
								}
							}
							break
					}
				},
				_createWave: function(w) {
					var imag = new Float32Array(w.length);
					var real = new Float32Array(w.length);
					for (var i = 1; i < w.length; ++i)
						imag[i] = w[i];
					return this.actx.createPeriodicWave(real, imag)
				},
				getAudioContext: function() {
					return this.actx
				},
				setAudioContext: function(actx, dest) {
					this.audioContext = this.actx = actx;
					this.dest = dest;
					if (!dest)
						this.dest = actx.destination;
					this.tsdiff = (typeof performance != 'undefined' ? performance.now() :
						0) * .001 - this.actx.currentTime;
					this.out = this.actx.createGain();
					this.comp = this.actx.createDynamicsCompressor();
					var blen = this.actx.sampleRate * .5 | 0;
					this.convBuf = this.actx.createBuffer(2, blen, this.actx.sampleRate);
					this.noiseBuf = {};
					this.noiseBuf.n0 = this.actx.createBuffer(1, blen, this.actx.sampleRate);
					this.noiseBuf.n1 = this.actx.createBuffer(1, blen, this.actx.sampleRate);
					var d1 = this.convBuf.getChannelData(0);
					var d2 = this.convBuf.getChannelData(1);
					var dn = this.noiseBuf.n0.getChannelData(0);
					var dr = this.noiseBuf.n1.getChannelData(0);
					for (var i = 0; i < blen; ++i) {
						if (i / blen < Math.random()) {
							d1[i] = Math.exp(-3 * i / blen) * (Math.random() - .5) * .5;
							d2[i] = Math.exp(-3 * i / blen) * (Math.random() - .5) * .5
						}
						dn[i] = Math.random() * 2 - 1
					}
					for (var jj = 0; jj < 64; ++jj) {
						var r1 = Math.random() * 10 + 1;
						var r2 = Math.random() * 10 + 1;
						for (i = 0; i < blen; ++i) {
							var dd = Math.sin((i / blen) * 2 * Math.PI * 440 * r1) * Math.sin((i /
								blen) * 2 * Math.PI * 440 * r2);
							dr[i] += dd / 8
						}
					}
					if (this.useReverb) {
						this.conv = this.actx.createConvolver();
						this.conv.buffer = this.convBuf;
						this.rev = this.actx.createGain();
						this.rev.gain.value = this.reverbLev;
						this.out.connect(this.conv);
						this.conv.connect(this.rev);
						this.rev.connect(this.comp)
					}
					this.setMasterVol();
					this.out.connect(this.comp);
					this.comp.connect(this.dest);
					this.chvol = [];
					this.chmod = [];
					this.chpan = [];
					this.wave = {
						"w9999": this._createWave("w9999")
					};
					this.lfo = this.actx.createOscillator();
					this.lfo.frequency.value = 5;
					this.lfo.start(0);
					for (i = 0; i < 16; ++i) {
						this.chvol[i] = this.actx.createGain();
						if (this.actx.createStereoPanner) {
							this.chpan[i] = this.actx.createStereoPanner();
							this.chvol[i].connect(this.chpan[i]);
							this.chpan[i].connect(this.out)
						} else {
							this.chpan[i] = null;
							this.chvol[i].connect(this.out)
						}
						this.chmod[i] = this.actx.createGain();
						this.lfo.connect(this.chmod[i]);
						this.pg[i] = 0;
						this.resetAllControllers(i)
					}
					this.setReverbLev();
					this.reset()
				}
			};
			for (var k in this.sy.properties)
				this[k] = this.sy.properties[k].value;
			this.setQuality(1);
			if (opt) {
				if (opt.useReverb != undefined)
					this.useReverb = opt.useReverb;
				if (opt.quality != undefined)
					this.setQuality(opt.quality);
				if (opt.voices != undefined)
					this.setVoices(opt.voices);
			}
			this.ready()
		}

		function _clone(obj, key, val) {
			if (typeof key == 'undefined') return _clone(obj, [], []);
			if (obj instanceof Object) {
				for (var i = 0; i < key.length; i++)
					if (key[i] === obj) return val[i];
				var ret;
				if (obj instanceof Array) ret = [];
				else ret = {};
				key.push(obj);
				val.push(ret);
				for (var k in obj)
					if (obj.hasOwnProperty(k)) ret[k] = _clone(obj[k], key, val);
				return ret
			}
			return obj
		}
		var _ac;

		function initAC() {
			if (!_ac) _ac = JZZ.lib.getAudioContext();
			return !!_ac
		}
		var _synth = {};
		var _noname = [];
		var _engine = {};
		_engine._info = function(name) {
			if (!name) name = 'JZZ.synth.Tiny';
			return {
				type: 'Web Audio',
				name: name,
				manufacturer: 'virtual',
				version: _version
			}
		};
		_engine._openOut = function(port, name) {
			initAC();
			if (!_ac) {
				port._crash('AudioContext not supported');
				return
			}
			var synth;
			if (typeof name !== 'undefined') {
				name = '' + name;
				if (!_synth[name]) _synth[name] = new WebAudioTinySynth();
				synth = _synth[name]
			} else {
				synth = new WebAudioTinySynth();
				_noname.push(synth)
			}
			synth.setAudioContext(_ac);
			port.plug = function(dest) {
				if (dest && (dest.context instanceof AudioContext || dest.context instanceof webkitAudioContext)) {
					synth.setAudioContext(dest.context, dest)
				}
			};
			port.setSynth = function(n, s, k) {
				synth.setTimbre(!!k, n, _clone(s))
			};
			port.getSynth = function(n, k) {
				return k ? _clone(synth.drummap[n - 35]) : _clone(synth.program[n])
			};
			port._info = _engine._info(name);
			port._receive = function(msg) {
				synth.send(msg)
			};
			port._resume()
		};
		JZZ.synth.Tiny = function(name) {
			return JZZ.lib.openMidiOut(name, _engine)
		};
		JZZ.synth.Tiny.register = function(name) {
			return initAC() ? JZZ.lib.registerMidiOut(name, _engine) : !1
		};
		JZZ.synth.Tiny.version = function() {
			return _version
		}
	}

	function _smf_parser_sakusei() {
		if (JZZ.MIDI.SMF) return;
		var _ver = '1.9.8';
		var _now = JZZ.lib.now;

		function _error(s) {
			throw new Error(s)
		}

		function _num(n) {
			var s = '';
			if (n > 0x1fffff) s += String.fromCharCode(((n >> 21) & 0x7f) + 0x80);
			if (n > 0x3fff) s += String.fromCharCode(((n >> 14) & 0x7f) + 0x80);
			if (n > 0x7f) s += String.fromCharCode(((n >> 7) & 0x7f) + 0x80);
			s += String.fromCharCode(n & 0x7f);
			return s
		}

		function _num2(n) {
			return String.fromCharCode(n >> 8) + String.fromCharCode(n & 0xff)
		}

		function _num4(n) {
			return String.fromCharCode((n >> 24) & 0xff) + String.fromCharCode((n >> 16) &
				0xff) + String.fromCharCode((n >> 8) & 0xff) + String.fromCharCode(n &
				0xff)
		}

		function _num4le(n) {
			return String.fromCharCode(n & 0xff) + String.fromCharCode((n >> 8) & 0xff) +
				String.fromCharCode((n >> 16) & 0xff) + String.fromCharCode((n >> 24) &
					0xff)
		}

		function _u8a2s(u) {
			var s = '';
			var len = u.byteLength;
			for (var i = 0; i < len; i++) s += String.fromCharCode(u[i]);
			return s
		}

		function _hex(x) {
			return (x < 16 ? '0' : '') + x.toString(16)
		}

		function SMF() {
			var self = this;
			if (!(self instanceof SMF)) {
				self = new SMF();
				delete self.ppqn
			}
			var type = 1;
			var ppqn = 96;
			var fps;
			var ppf;
			if (arguments.length == 1) {
				if (arguments[0] instanceof SMF) {
					return arguments[0].copy()
				}
				if (arguments[0] instanceof SYX) {
					self.type = 0;
					self.ppqn = ppqn;
					self.push(new MTrk());
					for (var i = 0; i < arguments[0].length; i++) self[0].add(0, arguments[0]
						[i]);
					return self
				}
				var data;
				try {
					if (arguments[0] instanceof ArrayBuffer) {
						data = _u8a2s(new Uint8Array(arguments[0]))
					}
				} catch (err) {}
				try {
					if (arguments[0] instanceof Uint8Array || arguments[0] instanceof Int8Array) {
						data = _u8a2s(new Uint8Array(arguments[0]))
					}
				} catch (err) {}
				try {
					if (arguments[0] instanceof Buffer) {
						data = arguments[0].toString('binary')
					}
				} catch (err) {}
				if (typeof arguments[0] == 'string' && arguments[0] != '0' && arguments[0] !=
					'1' && arguments[0] != '2') {
					data = arguments[0]
				}
				if (data == '') _error('Empty file');
				if (data) {
					self.load(data);
					return self
				}
				type = parseInt(arguments[0])
			} else if (arguments.length == 2) {
				type = parseInt(arguments[0]);
				ppqn = parseInt(arguments[1])
			} else if (arguments.length == 3) {
				type = parseInt(arguments[0]);
				fps = parseInt(arguments[1]);
				ppf = parseInt(arguments[2])
			} else if (arguments.length) _error('Invalid parameters');
			if (isNaN(type) || type < 0 || type > 2) _error('Invalid parameters');
			self.type = type;
			if (typeof fps == 'undefined') {
				if (isNaN(ppqn) || ppqn < 0 || ppqn > 0xffff) _error('Invalid parameters');
				self.ppqn = ppqn
			} else {
				if (fps != 24 && fps != 25 && fps != 29 && fps != 30) _error(
					'Invalid parameters');
				if (isNaN(ppf) || ppf < 0 || ppf > 0xff) _error('Invalid parameters');
				self.fps = fps;
				self.ppf = ppf
			}
			return self
		}
		SMF.version = function() {
			return _ver
		};
		SMF.num4 = _num4;
		SMF.prototype = [];
		SMF.prototype.constructor = SMF;
		SMF.prototype.copy = function() {
			var smf = new SMF();
			smf.type = this.type;
			smf.ppqn = this.ppqn;
			smf.fps = this.fps;
			smf.ppf = this.ppf;
			smf.rmi = this.rmi;
			smf.ntrk = this.ntrk;
			for (var i = 0; i < this.length; i++) smf.push(this[i].copy());
			return smf
		};

		function _issue(off, msg, data, tick, track) {
			var w = {
				off: off,
				msg: msg,
				data: data
			};
			if (typeof tick != 'undefined') w.tick = tick;
			if (typeof track != 'undefined') w.track = track;
			return w
		}
		SMF.prototype._complain = function(off, msg, data) {
			if (!this._warn) this._warn = [];
			this._warn.push(_issue(off, msg, data))
		};
		SMF.prototype.load = function(s) {
			var off = 0;
			if (s.substring(0, 4) == 'RIFF' && s.substring(8, 16) == 'RMIDdata') {
				this.rmi = !0;
				off = 20;
				s = s.substring(20, 20 + s.charCodeAt(16) + s.charCodeAt(17) * 0x100 + s.charCodeAt(
					18) * 0x10000 + s.charCodeAt(19) * 0x1000000)
			}
			_loadSMF(this, s, off)
		};
		var MThd0006 = 'MThd' + String.fromCharCode(0) + String.fromCharCode(0) +
			String.fromCharCode(0) + String.fromCharCode(6);

		function _loadSMF(self, s, off) {
			if (s.substring(0, 8) != MThd0006) {
				var z = s.indexOf(MThd0006);
				if (z != -1) {
					s = s.substring(z);
					self._complain(off, 'Extra leading characters', z);
					off += z
				} else _error('Not a MIDI file')
			}
			self._off = off;
			self.type = s.charCodeAt(8) * 16 + s.charCodeAt(9);
			self._off_type = off + 8;
			self.ntrk = s.charCodeAt(10) * 16 + s.charCodeAt(11);
			self._off_ntrk = off + 10;
			if (s.charCodeAt(12) > 0x7f) {
				self.fps = 0x100 - s.charCodeAt(12);
				self.ppf = s.charCodeAt(13);
				self._off_fps = off + 12;
				self._off_ppf = off + 13
			} else {
				self.ppqn = s.charCodeAt(12) * 256 + s.charCodeAt(13);
				self._off_ppqn = off + 12
			}
			if (self.type > 2) self._complain(8 + off, 'Invalid MIDI file type', self.type);
			else if (self.type == 0 && self.ntrk > 1) self._complain(10 + off,
				'Wrong number of tracks for the type 0 MIDI file', self.ntrk);
			if (!self.ppf && !self.ppqn) _error('Invalid MIDI header');
			var n = 0;
			var p = 14;
			while (p < s.length - 8) {
				var offset = p + off;
				var type = s.substring(p, p + 4);
				if (type == 'MTrk') n++;
				var len = (s.charCodeAt(p + 4) << 24) + (s.charCodeAt(p + 5) << 16) + (s.charCodeAt(
					p + 6) << 8) + s.charCodeAt(p + 7);
				if (len <= 0) {
					len = s.length - p - 8;
					self._complain(p + off + 4, 'Invalid track length', s.charCodeAt(p + 4) +
						'/' + s.charCodeAt(p + 5) + '/' + s.charCodeAt(p + 6) + '/' + s.charCodeAt(
							p + 7))
				}
				p += 8;
				var data = s.substring(p, p + len);
				self.push(new Chunk(type, data, offset));
				if (type == 'MThd') self._complain(offset, 'Unexpected chunk type', 'MThd');
				p += len
			}
			if (n != self.ntrk) {
				self._complain(off + 10, 'Incorrect number of tracks', self.ntrk);
				self.ntrk = n
			}
			if (!self.ntrk) _error('No MIDI tracks');
			if (!self.type && self.ntrk > 1 || self.type > 2) self.type = 1;
			if (p < s.length) self._complain(off + p, 'Extra trailing characters', s.length -
				p);
			if (p > s.length) self._complain(off + s.length, 'Incomplete data', p - s.length);
		}

		function Warn(obj) {
			if (!(this instanceof Warn)) return new Warn(obj);
			for (var k in obj)
				if (obj.hasOwnProperty(k)) this[k] = obj[k]
		}
		Warn.prototype.toString = function() {
			var a = [];
			if (typeof this.off != 'undefined') a.push('offset ' + this.off);
			if (typeof this.track != 'undefined') a.push('track ' + this.track);
			if (typeof this.tick != 'undefined') a.push('tick ' + this.tick);
			a.push('--');
			a.push(this.msg);
			if (typeof this.data != 'undefined') a.push('(' + this.data + ')');
			return a.join(' ')
		};
		SMF.prototype.tracks = function() {
			var t = 0;
			for (var i = 0; i < this.length; i++)
				if (this[i] instanceof MTrk) t++;
			return t
		};

		function _reset_state(w, s) {
			var i;
			for (i = 0; i < 16; i++) {
				if (s[i]) {
					if (s[i].rm && s[i].rl && s[i].rm[0][2] == 0x7f && s[i].rl[0][2] == 0x7f) {
						s[i].rm[1] = !0;
						s[i].rl[1] = !0
					}
					_check_unused(w, s, i, 'bm');
					_check_unused(w, s, i, 'bl');
					_check_unused(w, s, i, 'nm');
					_check_unused(w, s, i, 'nl');
					_check_unused(w, s, i, 'rm');
					_check_unused(w, s, i, 'rl')
				}
				s[i] = {}
			}
		}

		function _update_state(w, s, msg) {
			if (!msg.length || msg[0] < 0x80) return;
			if (msg.isGmReset() || msg.isGsReset() || msg.isXgReset()) {
				_reset_state(w, s);
				return
			}
			var st = msg[0] >> 4;
			var ch = msg[0] & 15;
			var m;
			if (st == 0xb) {
				switch (msg[1]) {
					case 0:
						_check_unused(w, s, ch, 'bm');
						s[ch].bm = [msg, !1];
						break;
					case 0x20:
						_check_unused(w, s, ch, 'bl');
						s[ch].bl = [msg, !1];
						break;
					case 0x62:
						_check_unused(w, s, ch, 'nl');
						_check_unused(w, s, ch, 'rm');
						_check_unused(w, s, ch, 'rl');
						s[ch].nl = [msg, !1];
						break;
					case 0x63:
						_check_unused(w, s, ch, 'nm');
						_check_unused(w, s, ch, 'rm');
						_check_unused(w, s, ch, 'rl');
						s[ch].nm = [msg, !1];
						break;
					case 0x64:
						_check_unused(w, s, ch, 'rl');
						_check_unused(w, s, ch, 'nm');
						_check_unused(w, s, ch, 'nl');
						s[ch].rl = [msg, !1];
						break;
					case 0x65:
						_check_unused(w, s, ch, 'rm');
						_check_unused(w, s, ch, 'nm');
						_check_unused(w, s, ch, 'nl');
						s[ch].rm = [msg, !1];
						break;
					case 0x6:
					case 0x26:
					case 0x60:
					case 0x61:
						if (s[ch].rm && s[ch].rl) {
							s[ch].rm[1] = !0;
							s[ch].rl[1] = !0
						}
						if (s[ch].rm && !s[ch].rl && !s[ch].rm[1]) {
							m = s[ch].rm[0];
							w.push(_issue(m._off, 'No matching RPN LSB', m.toString(), m.tt, m.track));
							s[ch].rm[1] = !0
						}
						if (!s[ch].rm && s[ch].rl && !s[ch].rl[1]) {
							m = s[ch].rl[0];
							w.push(_issue(m._off, 'No matching RPN MSB', m.toString(), m.tt, m.track));
							s[ch].rl[1] = !0
						}
						if (s[ch].nm && s[ch].nl) {
							s[ch].nm[1] = !0;
							s[ch].nl[1] = !0
						}
						if (s[ch].nm && !s[ch].nl && !s[ch].nm[1]) {
							m = s[ch].nm[0];
							w.push(_issue(m._off, 'No matching NRPN LSB', m.toString(), m.tt, m.track));
							s[ch].nm[1] = !0
						}
						if (!s[ch].nm && s[ch].nl && !s[ch].nl[1]) {
							m = s[ch].nl[0];
							w.push(_issue(m._off, 'No matching NRPN MSB', m.toString(), m.tt, m.track));
							s[ch].nl[1] = !0
						}
						if (!s[ch].rm && !s[ch].rl && !s[ch].nm && !s[ch].nl) {
							w.push(_issue(msg._off, 'RPN/NRPN not set', msg.toString(), msg.tt, msg
								.track))
						}
						if (s[ch].rm && s[ch].rl && s[ch].rm[0][2] == 0x7f && s[ch].rl[0][2] ==
							0x7f) {
							w.push(_issue(msg._off, 'RPN/NRPN not set', msg.toString(), msg.tt, msg
								.track))
						}
						break
				}
				return
			}
			if (st == 0xc) {
				if (s[ch].bm) s[ch].bm[1] = !0;
				if (s[ch].bl) s[ch].bl[1] = !0;
				if (s[ch].bl && !s[ch].bm) {
					m = s[ch].bl[0];
					w.push(_issue(m._off, 'No matching Bank Select MSB', m.toString(), m.tt,
						m.track))
				}
				if (s[ch].bm && !s[ch].bl) {
					m = s[ch].bm[0];
					w.push(_issue(m._off, 'No matching Bank Select LSB', m.toString(), m.tt,
						m.track))
				}
			}
		}

		function _check_unused(w, s, c, x) {
			if (s[c][x] && !s[c][x][1]) {
				var str;
				switch (x) {
					case 'bm':
					case 'bl':
						str = 'Unnecessary Bank Select';
						break;
					case 'nm':
					case 'nl':
						str = 'Unnecessary NRPN';
						break;
					case 'rm':
					case 'rl':
						str = 'Unnecessary RPN';
						break
				}
				var m = s[c][x][0];
				w.push(_issue(m._off, str, m.toString(), m.tt, m.track));
				delete s[c][x]
			}
		}
		SMF.prototype.validate = function() {
			var i, k, z;
			var w = [];
			if (this._warn)
				for (i = 0; i < this._warn.length; i++) w.push(Warn(this._warn[i]));
			var mm = _sort(this);
			k = 0;
			for (i = 0; i < this.length; i++)
				if (this[i] instanceof MTrk) {
					this[i]._validate(w, k);
					k++
				}
			var st = {};
			_reset_state(w, st);
			for (i = 0; i < mm.length; i++) {
				z = _validate_midi(mm[i], this.type == 1);
				if (z) {
					z.track = mm[i].track;
					w.push(z)
				}
				_update_state(w, st, mm[i])
			}
			_reset_state(w, st);
			w.sort(function(a, b) {
				return (a.off || 0) - (b.off || 0) || (a.track || 0) - (b.track || 0) ||
					(a.tick || 0) - (b.tick || 0)
			});
			if (w.length) {
				for (i = 0; i < w.length; i++) w[i] = Warn(w[i]);
				return w
			}
		};
		SMF.prototype.dump = function(rmi) {
			var s = '';
			if (rmi) {
				s = this.dump();
				return 'RIFF' + _num4le(s.length + 12) + 'RMIDdata' + _num4le(s.length) +
					s
			}
			this.ntrk = 0;
			for (var i = 0; i < this.length; i++) {
				if (this[i] instanceof MTrk) this.ntrk++;
				s += this[i].dump()
			}
			s = (this.ppqn ? _num2(this.ppqn) : String.fromCharCode(0x100 - this.fps) +
				String.fromCharCode(this.ppf)) + s;
			s = MThd0006 + String.fromCharCode(0) + String.fromCharCode(this.type) +
				_num2(this.ntrk) + s;
			return s
		};
		SMF.prototype.toBuffer = function(rmi) {
			return Buffer.from(this.dump(rmi), 'binary')
		};
		SMF.prototype.toUint8Array = function(rmi) {
			if (typeof ArrayBuffer === 'undefined' || typeof Uint8Array ===
				'undefined') return null;
			var str = this.dump(rmi);
			var buf = new ArrayBuffer(str.length);
			var arr = new Uint8Array(buf);
			for (var i = 0; i < str.length; i++) arr[i] = str.charCodeAt(i);
			return arr
		};
		SMF.prototype.toArrayBuffer = function(rmi) {
			var arr = this.toUint8Array(rmi);
			return arr ? arr.buffer : null
		};
		SMF.prototype.toInt8Array = function(rmi) {
			if (typeof Int8Array === 'undefined') return null;
			return new Int8Array(this.toArrayBuffer(rmi))
		};
		SMF.prototype.toString = function() {
			var i;
			this.ntrk = 0;
			for (i = 0; i < this.length; i++)
				if (this[i] instanceof MTrk) this.ntrk++;
			var a = ['SMF:', '  type: ' + this.type];
			if (this.ppqn) a.push('  ppqn: ' + this.ppqn);
			else a.push('  fps: ' + this.fps, '  ppf: ' + this.ppf);
			a.push('  tracks: ' + this.ntrk);
			for (i = 0; i < this.length; i++) {
				a.push(this[i].toString())
			}
			return a.join('\n')
		};

		function _var2num(s) {
			if (!s.length) return 0;
			if (s.charCodeAt(0) < 0x80) return [1, s.charCodeAt(0)];
			var x = s.charCodeAt(0) & 0x7f;
			x <<= 7;
			if (s.charCodeAt(1) < 0x80) return [2, x + s.charCodeAt(1)];
			x += s.charCodeAt(1) & 0x7f;
			x <<= 7;
			if (s.charCodeAt(2) < 0x80) return [3, x + s.charCodeAt(2)];
			x += s.charCodeAt(2) & 0x7f;
			x <<= 7;
			x += s.charCodeAt(3) & 0x7f;
			return [4, s.charCodeAt(3) < 0x80 ? x : -x]
		}

		function _msglen(n) {
			switch (n & 0xf0) {
				case 0x80:
				case 0x90:
				case 0xa0:
				case 0xb0:
				case 0xe0:
					return 2;
				case 0xc0:
				case 0xD0:
					return 1
			}
			switch (n) {
				case 0xf1:
				case 0xf3:
					return 1;
				case 0xf2:
					return 2
			}
			return 0
		}

		function _sort(smf) {
			var i, j;
			var tt = [];
			var mm = [];
			for (i = 0; i < smf.length; i++)
				if (smf[i] instanceof MTrk) tt.push(smf[i]);
			if (smf.type != 1) {
				for (i = 0; i < tt.length; i++) {
					for (j = 0; j < tt[i].length; j++) {
						tt[i][j].track = i;
						mm.push(tt[i][j])
					}
				}
			} else {
				var t = 0;
				var pp = [];
				for (i = 0; i < tt.length; i++) pp[i] = 0;
				while (!0) {
					var b = !0;
					var m = 0;
					for (i = 0; i < tt.length; i++) {
						while (pp[i] < tt[i].length && tt[i][pp[i]].tt == t) {
							tt[i][pp[i]].track = i;
							mm.push(tt[i][pp[i]]);
							pp[i]++
						}
						if (pp[i] >= tt[i].length) continue;
						if (b) m = tt[i][pp[i]].tt;
						b = !1;
						if (m > tt[i][pp[i]].tt) m = tt[i][pp[i]].tt
					}
					t = m;
					if (b) break
				}
			}
			return mm
		}
		SMF.prototype.annotate = function() {
			var mm = _sort(this);
			var ctxt = JZZ.Context();
			for (var i = 0; i < mm.length; i++) {
				if (mm[i].lbl) mm[i].lbl = undefined;
				ctxt._read(mm[i])
			}
			return this
		};
		SMF.prototype.player = function() {
			var pl = new Player();
			pl.ppqn = this.ppqn;
			pl.fps = this.fps;
			pl.ppf = this.ppf;
			var i;
			var e;
			var mm = _sort(this);
			if (this.type == 2) {
				var tr = 0;
				var m = 0;
				var t = 0;
				for (i = 0; i < mm.length; i++) {
					e = JZZ.MIDI(mm[i]);
					if (tr != e.track) {
						tr = e.track;
						m = t
					}
					t = e.tt + m;
					e.tt = t;
					pl._data.push(e)
				}
			} else {
				for (i = 0; i < mm.length; i++) {
					e = JZZ.MIDI(mm[i]);
					pl._data.push(e)
				}
			}
			pl._type = this.type;
			pl._tracks = this.tracks();
			pl._timing();
			return pl
		};

		function Chunk(t, d, off) {
			if (!(this instanceof Chunk)) return new Chunk(t, d, off);
			var i;
			if (this.sub[t]) return this.sub[t](t, d, off);
			if (typeof t != 'string' || t.length != 4) _error("Invalid chunk type: " +
				t);
			for (i = 0; i < t.length; i++)
				if (t.charCodeAt(i) < 0 || t.charCodeAt(i) > 255) _error(
					"Invalid chunk type: " + t);
			if (typeof d != 'string') _error("Invalid data type: " + d);
			for (i = 0; i < d.length; i++)
				if (d.charCodeAt(i) < 0 || d.charCodeAt(i) > 255) _error(
					"Invalid data character: " + d[i]);
			this.type = t;
			this.data = d;
			this._off = off
		}
		SMF.Chunk = Chunk;
		Chunk.prototype = [];
		Chunk.prototype.constructor = Chunk;
		Chunk.prototype.copy = function() {
			return new Chunk(this.type, this.data)
		};
		Chunk.prototype.sub = {
			'MTrk': function(t, d, off) {
				return new MTrk(d, off)
			}
		};
		Chunk.prototype.dump = function() {
			return this.type + _num4(this.data.length) + this.data
		};
		Chunk.prototype.toString = function() {
			return this.type + ': ' + this.data.length + ' bytes'
		};

		function _validate_msg_data(trk, s, p, m, t, off) {
			var x = s.substring(p, p + m);
			if (x.length < m) {
				trk._complain(off, 'Incomplete track data', m - x.length, t);
				x = (x + '\x00\x00').substring(0, m)
			}
			for (var i = 0; i < m; i++)
				if (x.charCodeAt(i) > 127) {
					trk._complain(off + i, 'Bad MIDI value set to 0', x.charCodeAt(i), t);
					x = x.substring(0, i) + '\x00' + x.substring(i + 1)
				}
			return x
		}

		function _validate_number(trk, s, off, t, tt) {
			var nn = _var2num(s);
			if (tt) t += nn[1];
			if (nn[1] < 0) {
				nn[1] = -nn[1];
				trk._complain(off, "Bad byte sequence", s.charCodeAt(0) + '/' + s.charCodeAt(
					1) + '/' + s.charCodeAt(2) + '/' + s.charCodeAt(3), t)
			} else if (nn[0] == 4 && nn[1] < 0x200000) {
				trk._complain(off, "Long VLQ value", s.charCodeAt(0) + '/' + s.charCodeAt(
					1) + '/' + s.charCodeAt(2) + '/' + s.charCodeAt(3), t)
			} else if (nn[0] == 3 && nn[1] < 0x4000) {
				trk._complain(off, "Long VLQ value", s.charCodeAt(0) + '/' + s.charCodeAt(
					1) + '/' + s.charCodeAt(2), t)
			} else if (nn[0] == 2 && nn[1] < 0x80) {
				trk._complain(off, "Long VLQ value", s.charCodeAt(0) + '/' + s.charCodeAt(
					1), t)
			}
			return nn
		}

		function MTrk(s, off) {
			if (!(this instanceof MTrk)) return new MTrk(s, off);
			this._off = off;
			this._orig = this;
			this._tick = 0;
			if (typeof s == 'undefined') {
				this.push(new Event(0, '\xff\x2f', ''));
				return
			}
			var t = 0;
			var p = 0;
			var w = '';
			var st;
			var m;
			var rs;
			off += 8;
			var offset = p + off;
			while (p < s.length) {
				m = _validate_number(this, s.substring(p, p + 4), offset, t, !0);
				p += m[0];
				t += m[1];
				offset = p + off;
				if (s.charCodeAt(p) == 0xff) {
					rs = !1;
					st = s.substring(p, p + 2);
					if (st.length < 2) {
						this._complain(offset, 'Incomplete track data', 3 - st.length, t);
						st = '\xff\x2f'
					}
					p += 2;
					m = _validate_number(this, s.substring(p, p + 4), offset + 2, t);
					p += m[0];
					this.push(new Event(t, st, s.substring(p, p + m[1]), offset));
					p += m[1]
				} else if (s.charCodeAt(p) == 0xf0 || s.charCodeAt(p) == 0xf7) {
					rs = !1;
					st = s.substring(p, p + 1);
					p += 1;
					m = _validate_number(this, s.substring(p, p + 4), offset + 1, t);
					p += m[0];
					this.push(new Event(t, st, s.substring(p, p + m[1]), offset));
					p += m[1]
				} else if (s.charCodeAt(p) & 0x80) {
					rs = !0;
					w = s.substring(p, p + 1);
					p += 1;
					m = _msglen(w.charCodeAt(0));
					if (w.charCodeAt(0) > 0xf0) this._complain(offset,
						'Unexpected MIDI message', w.charCodeAt(0).toString(16), t);
					this.push(new Event(t, w, _validate_msg_data(this, s, p, m, t, offset + 1),
						offset));
					p += m
				} else if (w.charCodeAt(0) & 0x80) {
					if (!rs) this._complain(offset, 'Interrupted running status', w.charCodeAt(
						0).toString(16), t);
					rs = !0;
					m = _msglen(w.charCodeAt(0));
					if (w.charCodeAt(0) > 0xf0) this._complain(offset,
						'Unexpected MIDI message', w.charCodeAt(0).toString(16), t);
					this.push(new Event(t, w, _validate_msg_data(this, s, p, m, t, offset),
						offset));
					p += m
				}
			}
		}
		SMF.MTrk = MTrk;
		MTrk.prototype = [];
		MTrk.prototype.constructor = MTrk;
		MTrk.prototype.type = 'MTrk';
		MTrk.prototype.copy = function() {
			var trk = new MTrk();
			trk.length = 0;
			for (var i = 0; i < this.length; i++) trk.push(new JZZ.MIDI(this[i]));
			return trk
		};

		function _shortmsg(msg) {
			var s = msg.toString();
			if (s.length > 80) {
				s = s.substring(0, 78);
				s = s.substring(0, s.lastIndexOf(' ')) + ' ...'
			}
			return s
		}

		function _metaevent_len(msg, name, len) {
			if (msg.dd.length < len) return _issue(msg._off, 'Invalid ' + name +
				' meta event: ' + (msg.dd.length ? 'data too short' : 'no data'),
				_shortmsg(msg), msg.tt);
			if (msg.dd.length > len) return _issue(msg._off, 'Invalid ' + name +
				' meta event: data too long', _shortmsg(msg), msg.tt);
		}

		function _timing_first_track(msg, name) {
			return _issue(msg._off, name + ' meta events must be in the first track',
				_shortmsg(msg), msg.tt)
		}

		function _validate_midi(msg, t1) {
			var issue;
			if (typeof msg.ff != 'undefined') {
				if (msg.ff > 0x7f) return _issue(msg._off, 'Invalid meta event', _shortmsg(
					msg), msg.tt);
				else if (msg.ff == 0) {
					issue = _metaevent_len(msg, 'Sequence Number', 2);
					if (issue) return issue
				} else if (msg.ff < 10) {
					if (!msg.dd.length) return _issue(msg._off,
						'Invalid Text meta event: no data', _shortmsg(msg), msg.tt);
				} else if (msg.ff == 32) {
					issue = _metaevent_len(msg, 'Channel Prefix', 1);
					if (issue) return issue;
					if (msg.dd.charCodeAt(0) > 15) return _issue(msg._off,
						'Invalid Channel Prefix meta event: incorrect data', _shortmsg(msg),
						msg.tt);
				} else if (msg.ff == 33) {
					issue = _metaevent_len(msg, 'MIDI Port', 1);
					if (issue) return issue;
					if (msg.dd.charCodeAt(0) > 127) return _issue(msg._off,
						'Invalid MIDI Port meta event: incorrect data', _shortmsg(msg), msg.tt
					);
				} else if (msg.ff == 47) {
					issue = _metaevent_len(msg, 'End of Track', 0);
					if (issue) return issue
				} else if (msg.ff == 81) {
					issue = _metaevent_len(msg, 'Tempo', 3);
					if (issue) return issue;
					if (t1 && msg.track) return _timing_first_track(msg, 'Tempo');
				} else if (msg.ff == 84) {
					issue = _metaevent_len(msg, 'SMPTE', 5);
					if (issue) return issue;
					if ((msg.dd.charCodeAt(0) & 0x1f) >= 24 || msg.dd.charCodeAt(1) >= 60 ||
						msg.dd.charCodeAt(2) >= 60 || msg.dd.charCodeAt(3) >= 30 || msg.dd.charCodeAt(
							4) >= 200 || msg.dd.charCodeAt(4) % 25) return _issue(msg._off,
						'Invalid SMPTE meta event: incorrect data', _shortmsg(msg), msg.tt);
					else if ((msg.dd.charCodeAt(0) >> 5) > 3) return _issue(msg._off,
						'Invalid SMPTE meta event: incorrect format', msg.dd.charCodeAt(0) >>
						5, msg.tt);
					if (t1 && msg.track) return _timing_first_track(msg, 'SMPTE');
				} else if (msg.ff == 88) {
					issue = _metaevent_len(msg, 'Time Signature', 4);
					if (issue) return issue;
					if (msg.dd.charCodeAt(1) > 8) return _issue(msg._off,
						'Invalid Time Signature meta event: incorrect data', _shortmsg(msg),
						msg.tt);
					if (t1 && msg.track) return _timing_first_track(msg, 'Time Signature');
				} else if (msg.ff == 89) {
					issue = _metaevent_len(msg, 'Key Signature', 2);
					if (issue) return issue;
					if (msg.dd.charCodeAt(1) > 1 || msg.dd.charCodeAt(0) > 255 || (msg.dd.charCodeAt(
							0) > 7 && msg.dd.charCodeAt(0) < 249)) return _issue(msg._off,
						'Invalid Key Signature meta event: incorrect data', msg.toString(),
						msg.tt);
				} else if (msg.ff == 127) {} else {
					return _issue(msg._off, 'Unknown meta event', _shortmsg(msg), msg.tt)
				}
			} else {}
		}
		MTrk.prototype._validate = function(w, k) {
			var i, z;
			if (this._warn)
				for (i = 0; i < this._warn.length; i++) {
					z = Warn(this._warn[i]);
					z.track = k;
					w.push(z)
				}
		};
		MTrk.prototype._complain = function(off, msg, data, tick) {
			if (!this._warn) this._warn = [];
			this._warn.push(_issue(off, msg, data, tick))
		};
		MTrk.prototype.dump = function() {
			var s = '';
			var t = 0;
			var m = '';
			var i, j;
			for (i = 0; i < this.length; i++) {
				s += _num(this[i].tt - t);
				t = this[i].tt;
				if (typeof this[i].dd != 'undefined') {
					s += '\xff';
					s += String.fromCharCode(this[i].ff);
					s += _num(this[i].dd.length);
					s += this[i].dd
				} else if (this[i][0] == 0xf0 || this[i][0] == 0xf7) {
					s += String.fromCharCode(this[i][0]);
					s += _num(this[i].length - 1);
					for (j = 1; j < this[i].length; j++) s += String.fromCharCode(this[i][j]);
				} else {
					if (this[i][0] != m) {
						m = this[i][0];
						s += String.fromCharCode(this[i][0])
					}
					for (j = 1; j < this[i].length; j++) s += String.fromCharCode(this[i][j]);
				}
			}
			return 'MTrk' + _num4(s.length) + s
		};
		MTrk.prototype.toString = function() {
			var a = ['MTrk:'];
			for (var i = 0; i < this.length; i++) {
				a.push(this[i].tt + ': ' + this[i].toString())
			}
			return a.join('\n  ')
		};

		function _msg(msg) {
			if (msg.length || msg.isSMF()) return msg;
			_error('Not a MIDI message')
		}
		MTrk.prototype.add = function(t, msg) {
			t = parseInt(t);
			if (isNaN(t) || t < 0) _error('Invalid parameter');
			var i, j;
			var a = [];
			try {
				a.push(JZZ.MIDI(msg))
			} catch (e) {
				for (i = 0; i < msg.length; i++) a.push(JZZ.MIDI(msg[i]));
			}
			if (!a.length) _error('Not a MIDI message');
			for (i = 0; i < a.length; i++) _msg(a[i]);
			if (this[this._orig.length - 1].tt < t) this[this._orig.length - 1].tt = t;
			if (msg.ff == 0x2f || msg[0] > 0xf0 && msg[0] != 0xf7) return this;
			for (i = 0; i < this._orig.length - 1; i++) {
				if (this._orig[i].tt > t) break
			}
			for (j = 0; j < a.length; j++) {
				msg = a[j];
				msg.tt = t;
				this._orig.splice(i, 0, msg);
				i++
			}
			return this
		};
		MTrk.prototype._sxid = 0x7f;
		MTrk.prototype._image = function() {
			var F = function() {};
			F.prototype = this._orig;
			var img = new F();
			img._ch = this._ch;
			img._sxid = this._sxid;
			img._tick = this._tick;
			return img
		};
		MTrk.prototype.send = function(msg) {
			this._orig.add(this._tick, msg);
			return this
		};
		MTrk.prototype.tick = function(t) {
			if (t != parseInt(t) || t < 0) throw RangeError('Bad tick value: ' + t);
			if (!t) return this;
			var img = this._image();
			img._tick = this._tick + t;
			return img
		};
		MTrk.prototype.sxId = function(id) {
			if (typeof id == 'undefined') id = MTrk.prototype._sxid;
			if (id == this._sxid) return this;
			if (id != parseInt(id) || id < 0 || id > 0x7f) throw RangeError(
				'Bad MIDI value: ' + id);
			var img = this._image();
			img._sxid = id;
			return img
		};
		MTrk.prototype.ch = function(c) {
			if (c == this._ch || typeof c == 'undefined' && typeof this._ch ==
				'undefined') return this;
			if (typeof c != 'undefined') {
				if (c != parseInt(c) || c < 0 || c > 15) throw RangeError(
					'Bad channel value: ' + c + ' (must be from 0 to 15)');
			}
			var img = this._image();
			img._ch = c;
			return img
		};
		MTrk.prototype.note = function(c, n, v, t) {
			this.noteOn(c, n, v);
			if (typeof this._ch == 'undefined') {
				if (t > 0) this.tick(t).noteOff(c, n);
			} else {
				if (v > 0) this.tick(v).noteOff(c);
			}
			return this
		};
		JZZ.lib.copyMidiHelpers(MTrk);

		function Event(t, s, d, off) {
			var midi;
			if (s.charCodeAt(0) == 0xff) {
				midi = JZZ.MIDI.smf(s.charCodeAt(1), d)
			} else {
				var a = [s.charCodeAt(0)];
				for (var i = 0; i < d.length; i++) a.push(d.charCodeAt(i));
				midi = JZZ.MIDI(a)
			}
			if (typeof off != 'undefined') midi._off = off;
			midi.tt = t;
			return midi
		}

		function Player() {
			var self = new JZZ.Widget();
			self._info.name = 'MIDI Player';
			self._info.manufacturer = 'on-Soft';
			self._info.version = _ver;
			self.playing = !1;
			self._loop = 0;
			self._data = [];
			self._hdr = [];
			self._pos = 0;
			self._tick = (function(x) {
				return function() {
					x.tick()
				}
			})(self);
			for (var k in Player.prototype)
				if (Player.prototype.hasOwnProperty(k)) self[k] = Player.prototype[k];
			return self
		}
		Player.prototype.onEnd = function() {};
		Player.prototype.loop = function(n) {
			if (n == parseInt(n) && n > 0) this._loop = n;
			else this._loop = n ? -1 : 0
		};
		Player.prototype.play = function() {
			if (JZZ.lib.getAudioContext()) JZZ.lib.getAudioContext().resume();
			this.event = undefined;
			this.playing = !0;
			this.paused = !1;
			this._ptr = 0;
			this._pos = 0;
			this._p0 = 0;
			this._t0 = _now();
			this._list = this._hdr;
			this.tick()
		};
		Player.prototype.stop = function() {
			this._pos = 0;
			this.playing = !1;
			this.event = 'stop';
			this.paused = undefined
		};
		Player.prototype.pause = function() {
			this.event = 'pause'
		};
		Player.prototype.resume = function() {
			if (this.playing) return;
			if (this.paused) {
				this.event = undefined;
				this._t0 = _now();
				this.playing = !0;
				this.paused = !1;
				this.tick()
			} else this.play()
		};
		Player.prototype.sndOff = function() {
			var c;
			for (c = 0; c < 16; c++) this._emit(JZZ.MIDI.allSoundOff(c));
			for (c = 0; c < 16; c++) this._emit(JZZ.MIDI.resetAllControllers(c));
		};

		function _filter(e) {
			this._receive(e)
		}
		Player.prototype._filter = _filter;
		Player.prototype.filter = function(f) {
			this._filter = f instanceof Function ? f : _filter
		};
		Player.prototype._receive = function(e) {
			if (e.isTempo() && this.ppqn) {
				this._mul = this.ppqn * (e.isMidi2 ? 100000.0 : 1000.0) / (e.getTempo() ||
					1);
				this.mul = this._mul * this._speed;
				this._t0 = _now();
				this._p0 = this._pos
			}
			this._emit(e)
		};
		Player.prototype.tick = function() {
			var t = _now();
			var e;
			this._pos = this._p0 + (t - this._t0) * this.mul;
			for (; this._ptr < this._list.length; this._ptr++) {
				e = this._list[this._ptr];
				if (e.tt > this._pos) break;
				this._filter(e)
			}
			if (this._ptr >= this._list.length) {
				if (this._list == this._hdr) {
					this._list = this._data;
					this._ptr = 0;
					this._p0 = 0;
					this._t0 = t
				} else {
					if (this._loop && this._loop != -1) this._loop--;
					if (this._loop) {
						this._ptr = 0;
						this._p0 = 0;
						this._t0 = t
					} else this.stop();
					this.onEnd()
				}
			}
			if (this.event == 'stop') {
				this.playing = !1;
				this.paused = !1;
				this._pos = 0;
				this._ptr = 0;
				this.sndOff();
				this.event = undefined
			}
			if (this.event == 'pause') {
				this.playing = !1;
				this.paused = !0;
				if (this._pos >= this._duration) this._pos = this._duration - 1;
				this._p0 = this._pos;
				this.sndOff();
				this.event = undefined
			}
			if (this.playing) JZZ.lib.schedule(this._tick);
		};
		Player.prototype.trim = function() {
			var i, j, e;
			var data = [];
			j = 0;
			for (i = 0; i < this._data.length; i++) {
				e = this._data[i];
				if (e.length || e.ff == 1 || e.ff == 5) {
					for (; j <= i; j++) data.push(this._data[j]);
				}
			}
			var dt = (i ? this._data[i - 1].tt : 0) - (j ? this._data[j - 1].tt : 0);
			this._data = data;
			this._timing();
			return dt
		};
		Player.prototype._timing = function() {
			var i, m, t, e;
			this._duration = this._data.length ? this._data[this._data.length - 1].tt :
				0;
			this._ttt = [];
			if (this.ppqn) {
				this._mul = this.ppqn / 500.0;
				m = this._mul;
				for (i = 0; i < this._hdr.length; i++) {
					e = this._hdr[i];
					if (e.isTempo()) m = this.ppqn * 100000.0 / (e.getTempo() || 1);
				}
				t = 0;
				this._durationMS = 0;
				this._ttt.push({
					t: 0,
					m: m,
					ms: 0
				});
				for (i = 0; i < this._data.length; i++) {
					e = this._data[i];
					if (e.isTempo()) {
						this._durationMS += (e.tt - t) / m;
						t = e.tt;
						m = this.ppqn * (e.isMidi2 ? 100000.0 : 1000.0) / (e.getTempo() || 1);
						this._ttt.push({
							t: t,
							m: m,
							ms: this._durationMS
						})
					}
				}
				this._durationMS += (this._duration - t) / m
			} else {
				this._mul = this.fps * this.ppf / 1000.0;
				this._ttt.push({
					t: 0,
					m: this._mul,
					ms: 0
				});
				this._durationMS = this._duration / this._mul
			}
			this._speed = 1;
			this.mul = this._mul;
			this._ttt.push({
				t: this._duration,
				m: 0,
				ms: this._durationMS
			});
			if (!this._durationMS) this._durationMS = 1
		};
		Player.prototype.speed = function(x) {
			if (typeof x != 'undefined') {
				if (isNaN(parseFloat(x)) || x <= 0) x = 1;
				this._speed = x;
				this.mul = this._mul * this._speed;
				this._p0 = this._pos - (_now() - this._t0) * this.mul
			}
			return this._speed
		};
		Player.prototype.type = function() {
			return this._type
		};
		Player.prototype.tracks = function() {
			return this._tracks
		};
		Player.prototype.duration = function() {
			return this._duration
		};
		Player.prototype.durationMS = function() {
			return this._durationMS
		};
		Player.prototype.position = function() {
			return this._pos
		};
		Player.prototype.positionMS = function() {
			return this.tick2ms(this._pos)
		};
		Player.prototype.jump = function(t) {
			if (isNaN(parseFloat(t))) _error('Not a number: ' + t);
			if (t < 0) t = 0.0;
			if (t >= this._duration) t = this._duration - 1;
			this._goto(t)
		};
		Player.prototype.jumpMS = function(ms) {
			if (isNaN(parseFloat(ms))) _error('Not a number: ' + ms);
			if (ms < 0) ms = 0.0;
			if (ms >= this._durationMS) ms = this._durationMS - 1;
			this._goto(this._ms2t(ms))
		};
		Player.prototype._t2ms = function(t) {
			if (!t) return 0.0;
			var i;
			for (i = 0; this._ttt[i].t < t; i++);
			i--;
			return this._ttt[i].ms + (t - this._ttt[i].t) / this._ttt[i].m
		};
		Player.prototype._ms2t = function(ms) {
			if (!ms) return 0.0;
			var i;
			for (i = 0; this._ttt[i].ms < ms; i++);
			i--;
			return this._ttt[i].t + (ms - this._ttt[i].ms) * this._ttt[i].m
		};
		Player.prototype._goto = function(t) {
			this._pos = t;
			if (!this.playing) this.paused = !!t;
			this._toPos();
			if (this.playing) this.sndOff();
		};
		Player.prototype._toPos = function() {
			var i, e;
			for (i = 0; i < this._hdr.length; i++) {
				e = this._hdr[i];
				if (e.isTempo()) this._mul = this.ppqn * 100000.0 / (e.getTempo() || 1);
			}
			for (this._ptr = 0; this._ptr < this._data.length; this._ptr++) {
				e = this._data[this._ptr];
				if (e.tt >= this._pos) break;
				if (e.isTempo() && this.ppqn) this._mul = this.ppqn * (e.isMidi2 ?
					100000.0 : 1000.0) / (e.getTempo() || 1);
			}
			this._list = this._data;
			this.mul = this._mul * this._speed;
			this._t0 = _now();
			this._p0 = this._pos
		};
		Player.prototype.tick2ms = function(t) {
			if (isNaN(parseFloat(t))) _error('Not a number: ' + t);
			if (t <= 0) return 0.0;
			if (t >= this._duration) return this._durationMS;
			return this._t2ms(t)
		};
		Player.prototype.ms2tick = function(t) {
			if (isNaN(parseFloat(t))) _error('Not a number: ' + t);
			if (t <= 0) return 0.0;
			if (t >= this._durationMS) return this._duration;
			return this._ms2t(t)
		};
		JZZ.MIDI.SMF = SMF;

		function _not_a_syx() {
			_error('Not a SYX file')
		}

		function SYX(arg) {
			var self = this instanceof SYX ? this : new SYX();
			self._orig = self;
			if (typeof arg != 'undefined') {
				if (arg instanceof SMF) {
					self.copy(arg.player()._data);
					return self
				}
				if (arg instanceof SYX) {
					self.copy(arg);
					return self
				}
				try {
					if (arg instanceof ArrayBuffer) {
						arg = _u8a2s(new Uint8Array(arg))
					}
				} catch (err) {}
				try {
					if (arg instanceof Uint8Array || arg instanceof Int8Array) {
						arg = _u8a2s(new Uint8Array(arg))
					}
				} catch (err) {}
				try {
					if (arg instanceof Buffer) {
						arg = arg.toString('binary')
					}
				} catch (err) {}
				if (typeof arg != 'string') {
					arg = String.fromCharCode.apply(null, arg)
				}
				var x;
				var msg = [];
				var i = 0;
				var off = 0;
				if (!arg.length) _error('Empty file');
				while (i < arg.length) {
					if (arg.charCodeAt(i) != 0xf0) _not_a_syx();
					while (i < arg.length) {
						x = arg.charCodeAt(i);
						msg.push(x);
						if (x == 0xf7) {
							msg = JZZ.MIDI(msg);
							msg._off = off;
							self.push(JZZ.MIDI(msg));
							msg = [];
							off = i + 1;
							break
						}
						i++
					}
					i++
				}
				if (msg.length) _not_a_syx();
				return self
			}
			return self
		}
		SYX.version = function() {
			return _ver
		};
		SYX.prototype = [];
		SYX.prototype.constructor = SYX;
		SYX.prototype.copy = function(data) {
			for (var i = 0; i < data.length; i++)
				if (!data[i].isSMF()) {
					if (data[i].isFullSysEx()) this.push(JZZ.MIDI(data[i]));
					else _not_a_syx()
				}
		};
		SYX.prototype.validate = function() {
			return []
		};
		SYX.prototype.dump = function() {
			var i, j, s = '';
			for (i = 0; i < this.length; i++)
				for (j = 0; j < this[i].length; j++) s += String.fromCharCode(this[i][j]);
			return s
		};
		SYX.prototype.toBuffer = function() {
			return Buffer.from(this.dump(), 'binary')
		};
		SYX.prototype.toUint8Array = function() {
			if (typeof ArrayBuffer === 'undefined' || typeof Uint8Array ===
				'undefined') return null;
			var str = this.dump();
			var buf = new ArrayBuffer(str.length);
			var arr = new Uint8Array(buf);
			for (var i = 0; i < str.length; i++) arr[i] = str.charCodeAt(i);
			return arr
		};
		SYX.prototype.toArrayBuffer = function() {
			var arr = this.toUint8Array();
			return arr ? arr.buffer : null
		};
		SYX.prototype.toInt8Array = function() {
			if (typeof Int8Array === 'undefined') return null;
			return new Int8Array(this.toArrayBuffer())
		};
		SYX.prototype.toString = function() {
			var i;
			var a = ['SYX:'];
			for (i = 0; i < this.length; i++) {
				a.push(this[i].toString())
			}
			return a.join('\n  ')
		};
		SYX.prototype.annotate = function() {
			var ctxt = JZZ.Context();
			for (var i = 0; i < this.length; i++) {
				if (this[i].lbl) this[i].lbl = undefined;
				ctxt._read(this[i])
			}
			return this
		};
		SYX.prototype.player = function() {
			var pl = new Player();
			pl.ppqn = 96;
			var i;
			for (i = 0; i < this.length; i++) {
				var e = JZZ.MIDI(this[i]);
				e.tt = 0;
				pl._data.push(e)
			}
			pl._type = 'syx';
			pl._tracks = 1;
			pl._timing();
			pl.sndOff = function() {};
			return pl
		};
		SYX.prototype._sxid = 0x7f;
		SYX.prototype._image = function() {
			var F = function() {};
			F.prototype = this._orig;
			var img = new F();
			img._ch = this._ch;
			img._sxid = this._sxid;
			return img
		};
		SYX.prototype.add = function(msg) {
			msg = JZZ.MIDI(msg);
			if (msg.isFullSysEx()) this._orig.push(msg);
			return this
		};
		SYX.prototype.send = function(msg) {
			return this.add(msg)
		};
		SYX.prototype.sxId = function(id) {
			if (typeof id == 'undefined') id = SYX.prototype._sxid;
			if (id == this._sxid) return this;
			if (id != parseInt(id) || id < 0 || id > 0x7f) throw RangeError(
				'Bad MIDI value: ' + id);
			var img = this._image();
			img._sxid = id;
			return img
		};
		SYX.prototype.ch = function(c) {
			if (c == this._ch || typeof c == 'undefined' && typeof this._ch ==
				'undefined') return this;
			if (typeof c != 'undefined') {
				if (c != parseInt(c) || c < 0 || c > 15) throw RangeError(
					'Bad channel value: ' + c + ' (must be from 0 to 15)');
			}
			var img = this._image();
			img._ch = c;
			return img
		};
		JZZ.lib.copyMidiHelpers(SYX);
		JZZ.MIDI.SYX = SYX;

		function Clip(arg) {
			var self = this instanceof Clip ? this : new Clip();
			self._orig = self;
			self._tick = 0;
			self.ppqn = 96;
			if (typeof arg != 'undefined') {
				if (arg instanceof Clip) {
					_copyClip(self, arg);
					return self
				}
				try {
					if (arg instanceof ArrayBuffer) {
						arg = _u8a2s(new Uint8Array(arg))
					}
				} catch (err) {}
				try {
					if (arg instanceof Uint8Array || arg instanceof Int8Array) {
						arg = _u8a2s(new Uint8Array(arg))
					}
				} catch (err) {}
				try {
					if (arg instanceof Buffer) {
						arg = arg.toString('binary')
					}
				} catch (err) {}
				if (typeof arg != 'string') {
					arg = String.fromCharCode.apply(null, arg)
				}
				_loadClip(self, arg, 0);
				return self
			}
			if (!self.header) self.header = new ClipHdr();
			if (!self.length) {
				var msg = JZZ.UMP.umpEndClip();
				msg.tt = 0;
				self.push(msg)
			}
			return self
		}
		Clip.version = function() {
			return _ver
		};
		Clip.prototype = [];
		Clip.prototype.constructor = Clip;
		Clip.prototype._sxid = 0x7f;
		var SMF2CLIP = 'SMF2CLIP';
		Clip.prototype._image = function() {
			var F = function() {};
			F.prototype = this._orig;
			var img = new F();
			img._gr = this._gr;
			img._ch = this._ch;
			img._sxid = this._sxid;
			img._tick = this._tick;
			return img
		};
		Clip.prototype.send = function(msg) {
			return this.add(this._tick, msg)
		};
		Clip.prototype.tick = function(t) {
			if (t != parseInt(t) || t < 0) throw RangeError('Bad tick value: ' + t);
			if (!t) return this;
			var img = this._image();
			img._tick = this._tick + t;
			return img
		};

		function _ump(msg) {
			if (!msg || !msg.length) _error('Not a MIDI message');
			var i;
			var a = [];
			try {
				a.push(JZZ.UMP(msg))
			} catch (e) {
				for (i = 0; i < msg.length; i++) {
					if (!msg[i] || !msg[i].length) _error('Not a MIDI message');
					a.push(JZZ.UMP(msg[i]))
				}
			}
			return a
		}
		Clip.prototype.add = function(t, msg) {
			var i, j, d, e;
			t = parseInt(t);
			if (isNaN(t) || t < 0) _error('Invalid parameter');
			var arr = _ump(msg);
			var self = this;
			if (this.length) e = this._orig[this._orig.length - 1];
			if (e && !e.isEndClip()) e = undefined;
			if (e && e.tt < t) e.tt = t;
			for (i = 0; i < arr.length; i++) {
				msg = arr[i];
				if (msg.isStartClip() || msg.isEndClip()) continue;
				if (msg.isDelta()) {
					d = msg.getDelta();
					t += d;
					if (e && e.tt < t) e.tt = t;
					self = self.tick(msg.getDelta());
					continue
				}
				msg.tt = t;
				for (j = 0; j < this._orig.length; j++)
					if (this._orig[j].tt > t || this._orig[j] == e) break;
				this._orig.splice(j, 0, msg)
			}
			return self
		};
		Clip.prototype.sxId = function(id) {
			if (typeof id == 'undefined') id = Clip.prototype._sxid;
			if (id == this._sxid) return this;
			if (id != parseInt(id) || id < 0 || id > 0x7f) throw RangeError(
				'Bad MIDI value: ' + id);
			var img = this._image();
			img._sxid = id;
			return img
		};
		Clip.prototype.gr = function(g) {
			if (g == this._gr || typeof g == 'undefined' && typeof this._gr ==
				'undefined') return this;
			if (typeof g != 'undefined') {
				if (g != parseInt(g) || g < 0 || g > 15) throw RangeError(
					'Bad channel value: ' + g + ' (must be from 0 to 15)');
			}
			var img = this._image();
			img._gr = g;
			return img
		};
		Clip.prototype.ch = function(c) {
			if (c == this._ch || typeof c == 'undefined' && typeof this._ch ==
				'undefined') return this;
			if (typeof c != 'undefined') {
				if (c != parseInt(c) || c < 0 || c > 15) throw RangeError(
					'Bad channel value: ' + c + ' (must be from 0 to 15)');
			}
			var img = this._image();
			img._ch = c;
			return img
		};

		function ClipHdr() {
			this._orig = this;
			this._tick = 0
		}
		ClipHdr.prototype = [];
		ClipHdr.prototype.constructor = ClipHdr;
		ClipHdr.prototype._image = Clip.prototype._image;
		ClipHdr.prototype.send = Clip.prototype.send;
		ClipHdr.prototype.tick = Clip.prototype.tick;
		ClipHdr.prototype.gr = Clip.prototype.gr;
		ClipHdr.prototype.ch = Clip.prototype.ch;
		ClipHdr.prototype.sxId = Clip.prototype.sxId;
		ClipHdr.prototype.add = Clip.prototype.add;

		function _copyClip(clip, x) {
			var i, m;
			clip.length = 0;
			clip.header = new ClipHdr();
			clip.ppqn = x.ppqn;
			for (i = 0; i < x.header.length; i++) {
				m = new JZZ.UMP(x.header[i]);
				m.tt = x.header[i].tt;
				clip.header.push(m)
			}
			for (i = 0; i < x.length; i++) {
				m = new JZZ.UMP(x[i]);
				m.tt = x[i].tt;
				clip.push(m)
			}
		}

		function _loadClip(clip, s, off) {
			if (!s.length) _error('Empty clip');
			if (s.substring(0, 8) != SMF2CLIP) {
				var z = s.indexOf(SMF2CLIP);
				if (z != -1) {
					off += z;
					clip._complain(off, 'Extra leading characters', off)
				} else _error('Not a clip')
			}
			off += 8;
			var a, i, m, t, len, prev;
			clip.length = 0;
			clip.header = new ClipHdr();
			clip.ppqn = -1;
			var inHdr = !0;
			var ended = !1;
			var tt = 0;
			while (off < s.length) {
				t = s.charCodeAt(off) >> 4;
				len = [4, 4, 4, 8, 8, 16, 4, 4, 8, 8, 8, 12, 12, 16, 16, 16][t];
				a = [];
				if (s.length < off + len) {
					for (i = off; i < s.length; i++) a.push(_hex(s.charCodeAt(i)));
					clip._complain(off, 'Incomplete message', a.join(' '));
					off += len;
					break
				}
				for (i = 0; i < len; i++) a.push(s.charCodeAt(off + i));
				prev = m;
				m = JZZ.UMP(a);
				if (m.isDelta()) {
					if (prev && prev.isDelta()) clip._complain(off,
						'Consequential Delta Ticks message');
					tt += m.getDelta()
				} else {
					m.tt = tt;
					m.off = off;
					if (prev && !prev.isDelta()) {
						clip._complain(off, "Missing Delta Ticks message", m.toString(), tt)
					}
					if (inHdr) {
						if (m.isStartClip()) {
							tt = 0;
							inHdr = !1
						} else if (m.isTicksPQN()) {
							if (clip.ppqn != -1) clip._complain(off, 'Multiple Ticks PQN message');
							clip.ppqn = m.getTicksPQN();
							if (!clip.ppqn) {
								clip._complain(off, 'Bad Ticks PQN value: 0');
								clip.ppqn = 96
							}
						} else if (m.isEndClip()) {
							clip._complain(off, 'Unexpected End of Clip message')
						} else clip.header.push(m)
					} else {
						if (m.isStartClip()) {
							clip._complain(off, 'Repeated Start of Clip message')
						} else if (m.isEndClip()) {
							if (ended) clip._complain(off, 'Repeated End of Clip message');
							ended = !0
						} else clip.push(m)
					}
				}
				off += len
			}
			m = JZZ.UMP.umpEndClip();
			m.tt = tt;
			clip.push(m);
			if (clip.ppqn == -1) {
				clip._complain(off, 'Missing Ticks PQN message');
				clip.ppqn = 96
			}
			if (inHdr) clip._complain(off, 'No Start of Clip message');
			else if (!ended) clip._complain(off, 'No End of Clip message');
		}
		Clip.prototype._complain = function(off, msg, data, tick) {
			if (!this._warn) this._warn = [];
			var w = {
				off: off,
				msg: msg,
				data: data
			};
			if (typeof tick != 'undefined') w.tick = tick;
			this._warn.push(w)
		};

		function _validate_clip(clip) {
			var i, k, d, m;
			var p = {};
			for (i = 0; i < clip.length; i++) {
				m = clip[i];
				k = undefined;
				if (m.isFlex()) {
					k = (m[0] & 0xf) + (m[1] & 0x3f) * 16;
					k = 'f' + k;
					d = m[1] >> 6
				}
				if (m.isData()) {
					k = 'd' + (m[0] & 0xf);
					d = (m[1] >> 4) & 3
				}
				if (m.isSX()) {
					k = 's' + (m[0] & 0xf);
					d = (m[1] >> 4) & 3
				}
				if (k) {
					if (p[k]) {
						if (d == 0 || d == 1) clip._complain(p[k].off, 'Missing series end', p[k]
							.toString(), p[k].tt);
					} else {
						if (d == 2 || d == 3) clip._complain(m.off, 'Missing series start', m.toString(),
							m.tt);
					}
					p[k] = (d == 0 || d == 3) ? undefined : m
				}
			}
			d = Object.keys(p);
			for (i = 0; i < d.length; i++) {
				m = p[d[i]];
				if (m) clip._complain(m.off, 'Missing series end', m.toString(), m.tt);
			}
		}
		Clip.prototype.validate = function() {
			var i;
			var w = [];
			_validate_clip(this);
			if (this._warn)
				for (i = 0; i < this._warn.length; i++) w.push(Warn(this._warn[i]));
			if (w.length) {
				for (i = 0; i < w.length; i++) w[i] = Warn(w[i]);
				w.sort(function(a, b) {
					return (a.off || 0) - (b.off || 0) || (a.tick || 0) - (b.tick || 0)
				});
				return w
			}
		};
		Clip.prototype.dump = function() {
			var i, tt;
			var a = [SMF2CLIP];
			a.push(JZZ.UMP.umpDelta(0).dump());
			a.push(JZZ.UMP.umpTicksPQN(this.ppqn).dump());
			tt = 0;
			for (i = 0; i < this.header.length; i++) {
				a.push(JZZ.UMP.umpDelta(this.header[i].tt - tt).dump());
				a.push(this.header[i].dump());
				tt = this.header[i].tt
			}
			a.push(JZZ.UMP.umpDelta(0).dump());
			a.push(JZZ.UMP.umpStartClip().dump());
			tt = 0;
			for (i = 0; i < this.length; i++) {
				a.push(JZZ.UMP.umpDelta(this[i].tt - tt).dump());
				a.push(this[i].dump());
				tt = this[i].tt
			}
			return a.join('')
		};
		Clip.prototype.toBuffer = function() {
			return Buffer.from(this.dump(), 'binary')
		};
		Clip.prototype.toUint8Array = function() {
			if (typeof ArrayBuffer === 'undefined' || typeof Uint8Array ===
				'undefined') return null;
			var str = this.dump();
			var buf = new ArrayBuffer(str.length);
			var arr = new Uint8Array(buf);
			for (var i = 0; i < str.length; i++) arr[i] = str.charCodeAt(i);
			return arr
		};
		Clip.prototype.toArrayBuffer = function() {
			var arr = this.toUint8Array();
			return arr ? arr.buffer : null
		};
		Clip.prototype.toInt8Array = function() {
			if (typeof Int8Array === 'undefined') return null;
			return new Int8Array(this.toArrayBuffer())
		};
		Clip.prototype.toString = function() {
			var i;
			var a = [SMF2CLIP, 'Header'];
			a.push('  0: ' + JZZ.UMP.umpTicksPQN(this.ppqn));
			for (i = 0; i < this.header.length; i++) a.push('  ' + this.header[i].tt +
				': ' + this.header[i]);
			a.push('Data', '  0: ' + JZZ.UMP.umpStartClip());
			for (i = 0; i < this.length; i++) a.push('  ' + this[i].tt + ': ' + this[i]);
			return a.join('\n')
		};
		Clip.prototype.annotate = function() {
			var i, ctxt;
			ctxt = JZZ.Context();
			for (i = 0; i < this.header.length; i++) {
				if (this.header[i].lbl) this.header[i].lbl = undefined;
				ctxt._read(this.header[i])
			}
			ctxt = JZZ.Context();
			for (i = 0; i < this.length; i++) {
				if (this[i].lbl) this[i].lbl = undefined;
				ctxt._read(this[i])
			}
			return this
		};
		Clip.prototype.player = function() {
			var pl = new Player();
			pl.ppqn = this.ppqn;
			var i, e;
			for (i = 0; i < this.header.length; i++) {
				e = JZZ.MIDI2(this.header[i]);
				pl._hdr.push(e)
			}
			for (i = 0; i < this.length; i++) {
				e = JZZ.MIDI2(this[i]);
				pl._data.push(e)
			}
			pl._type = 'clip';
			pl._tracks = 1;
			pl._timing();
			pl.sndOff = function() {};
			return pl
		};
		JZZ.lib.copyMidi2Helpers(Clip);
		JZZ.lib.copyMidi2Helpers(ClipHdr);
		JZZ.MIDI.Clip = Clip
	}

	function _player_gui_sakusei() {
		if (!JZZ.gui) JZZ.gui = {};
		if (JZZ.gui.Player) return;

		function nop() {}
		var _jzz = function() {
			return JZZ(Player.jzzOptions)
		};
		var _noBtn = {
			on: nop,
			off: nop,
			disable: nop,
			title: nop,
			div: {}
		};
		var theme = {
			container: {
				backgroundColor: '#ffffff',
				borderRadius: '4px',
				borderWidth: '1px',
				borderColor: '#e0e0e0',
				boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
			},
			lbl: {
				color: '#444444',
				fontSize: '12px'
			},
			btn: {
				borderRadius: '4px',
				backgroundColor: {
					on: '#00d1b2',
					off: '#ffffff',
					disable: '#f9f9f9'
				},
				borderColor: {
					on: '#cccccc',
					off: '#e0e0e0',
					disable: '#eeeeee'
				},
				svgFill: {
					on: '#222222',
					off: '#555555',
					disable: '#bbbbbb'
				},
				close: {
					borderRadius: '50%',
					backgroundColor: '#ff5f56'
				}
			},
			rail: {
				borderRadius: '4px',
				borderWidth: '0px',
				backgroundColor: {
					enable: '#eee',
					disable: '#f5f5f5'
				},
				borderColor: {
					enable: '#e0e0e0',
					disable: '#eeeeee'
				}
			},
			caret: {
				borderRadius: '50%',
				borderWidth: '1px',
				backgroundColor: {
					mouseDown: '#ffffff',
					mouseUp: '#ffffff',
					enable: '#ffffff',
					disable: '#f0f0f0'
				},
				borderColor: {
					enable: '#cccccc',
					disable: '#e0e0e0'
				}
			},
			svg: {
				play: '<svg fill="#444" height="18" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg"><path d="M8 5v14l11-7z"/><path d="M0 0h24v24H0z" fill="none"/></svg>',
				pause: '<svg fill="#444" height="18" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/><path d="M0 0h24v24H0z" fill="none"/></svg>',
				stop: '<svg fill="#444" height="18" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h24v24H0z" fill="none"/><path d="M6 6h12v12H6z"/></svg>',
				loop: '<svg fill="#444" height="18" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h24v24H0z" fill="none"/><path d="M12 5V2.4L7.5 6 12 9.6V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8"/></svg>',
				more: '<svg fill="#444" height="18" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h24v24H0z" fill="none"/><path d="M12 3v9.3l-1.5-.3a4.5 4.5 0 1 0 4.4 5h.1V8c1.3 0 2 0 4 1V4c-2-1-4-1-7-1"/></svg>',
				open: '<svg fill="#444" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"><path fill="none" d="M0 0h24v24H0V0z"/><path d="M10 4H2v16h20V6H12l-2-2z"/></svg>',
				volume: '<svg fill="#444" height="18" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h24v24H0z" fill="none"/><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
				mute: '<svg fill="#444" height="18" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h24v24H0z" fill="none"/><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>',
				close: '<svg stroke="#fff" xmlns="http://www.w3.org/2000/svg" width="7" height="7" viewBox="0 0 7 7"><line x1="1" y1="1" x2="6" y2="6"/><line x1="1" y1="6" x2="6" y2="1"/></svg>'
			}
		};

		function Btn(html) {
			this.div = document.createElement('div');
			this.div.style.display = 'inline-block';
			this.div.style.position = 'absolute';
			this.div.style.boxSizing = 'content-box';
			this.div.style.top = '8px';
			this.div.style.margin = '0';
			this.div.style.padding = '2px';
			this.div.style.borderRadius = theme.btn.borderRadius;
			this.div.style.borderStyle = 'solid';
			this.div.style.borderWidth = theme.container.borderWidth;
			this.div.style.borderColor = theme.btn.borderColor.disable;
			this.div.style.backgroundColor = theme.btn.backgroundColor.disable;
			this.div.style.lineHeight = '0';
			this.div.style.lineSpasing = '0';
			this.div.style.width = '18px';
			this.div.style.height = '18px';
			this.div.innerHTML = html
		}
		Btn.prototype.on = function() {
			this.div.setAttribute('aria-pressed', 'true');
			this.div.removeAttribute('aria-disabled');
			this.div.style.backgroundColor = theme.btn.backgroundColor.on;
			this.div.style.borderColor = theme.btn.borderColor.on;
			this.div.firstChild.style.fill = theme.btn.svgFill.on
		};
		Btn.prototype.off = function() {
			this.div.setAttribute('aria-pressed', 'false');
			this.div.removeAttribute('aria-disabled');
			this.div.style.backgroundColor = theme.btn.backgroundColor.off;
			this.div.style.borderColor = theme.btn.borderColor.off;
			this.div.firstChild.style.fill = theme.btn.svgFill.off
		};
		Btn.prototype.disable = function() {
			this.div.setAttribute('aria-disabled', 'true');
			this.div.style.backgroundColor = theme.btn.backgroundColor.disable;
			this.div.style.borderColor = theme.btn.borderColor.disable;
			this.div.firstChild.style.fill = theme.btn.svgFill.disable
		};
		Btn.prototype.title = function(s) {
			this.div.title = s;
			this.div.setAttribute('aria-label', s)
		};

		function _stopProp(e) {
			e.stopPropagation();
			e.preventDefault()
		}
		var _fmtTime = function(ms) {
			var s = Math.floor((ms > 0 ? ms : 0) / 1000),
				h = Math.floor(s / 3600),
				m = Math.floor(s / 60) % 60;
			s = s % 60;
			return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' :
				'') + s
		};
		var _speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
		var _speedNum = function(x) {
			return String(Math.round(x * 100) / 100)
		};
		var _speedText = function(x) {
			return '×' + _speedNum(x)
		};
		var _speedFont = (function() {
			var ctx = null;
			try {
				ctx = document.createElement('canvas').getContext('2d')
			} catch (e) {}
			return function(text) {
				var w;
				if (ctx) {
					ctx.font = '100px sans-serif';
					w = ctx.measureText(text).width / 100
				} else w = 0.84 + 0.64 * text.replace(/[^0-9]/g, '').length + 0.32 * (
					text.split('.').length - 1);
				return Math.max(8, Math.min(12, Math.floor(21 / w)))
			}
		})();

		function _bindSel(self, sel, fire, key, close) {
			var st = {
				key: !1,
				tt: 0,
				done: !1
			};
			sel._st = st;
			var now = function() {
				return new Date().getTime()
			};
			var touching = function() {
				return st.tt && now() - st.tt < 1500
			};
			var go = function() {
				if (st.done) return;
				st.done = !0;
				setTimeout(function() {
					st.done = !1
				}, 400);
				self[fire]()
			};
			var touched = function() {
				st.tt = now();
				st.key = !1
			};
			sel.addEventListener('touchstart', function(e) {
				touched();
				var t = e.touches && e.touches[0];
				st.mv = !1;
				st.x = t ? t.clientX : 0;
				st.y = t ? t.clientY : 0
			});
			sel.addEventListener('touchmove', function(e) {
				var t = e.touches && e.touches[0];
				if (t && (Math.abs(t.clientX - st.x) > 10 || Math.abs(t.clientY - st.y) >
						10)) st.mv = !0
			});
			sel.addEventListener('touchend', function(e) {
				touched();
				if (st.mv) return;
				var o = e.target,
					t = e.changedTouches && e.changedTouches[0];
				if ((!o || o.tagName != 'OPTION') && t && document.elementFromPoint) o =
					document.elementFromPoint(t.clientX, t.clientY);
				if (o && o.tagName == 'OPTION' && o.parentNode === sel) {
					sel.selectedIndex = o.index;
					if (e.cancelable) e.preventDefault();
					go()
				}
			});
			sel.addEventListener('mousedown', function() {
				st.key = !1
			});
			sel.addEventListener('change', function() {
				if (!st.key) go()
			});
			sel.addEventListener('input', function() {
				if (!st.key && touching()) go()
			});
			sel.addEventListener('click', function() {
				if (st.key) return;
				if (touching()) {
					setTimeout(function() {
						if (sel.style.display != 'none') go()
					}, 250)
				} else go()
			});
			sel.addEventListener('keydown', function(e) {
				st.key = !0;
				self[key](e)
			});
			sel.addEventListener('focusout', function() {
				if (touching()) {
					setTimeout(function() {
						if (document.activeElement !== sel) self[close]()
					}, 350)
				} else self[close]()
			})
		}

		function _createGUI(self, arg) {
			var setStyle = function(el, props) {
				var prefixes = ['Webkit', 'Moz', 'ms', 'O'];
				for (var prop in props) {
					var val = props[prop];
					el.style[prop] = val;
					var capitalized = prop.charAt(0).toUpperCase() + prop.slice(1);
					for (var i = 0; i < prefixes.length; i++) {
						el.style[prefixes[i] + capitalized] = val
					}
				}
			};
			var W = parseInt(arg.width, 10);
			W = isNaN(W) ? 270 : Math.max(270, W);
			self._width = W;
			self.gui = document.createElement('div');
			setStyle(self.gui, {
				display: 'inline-block',
				position: 'relative',
				boxSizing: 'content-box',
				margin: '0px',
				padding: '0px',
				borderRadius: theme.container.borderRadius,
				borderStyle: 'none',
				backgroundColor: theme.container.backgroundColor,
				width: W + 'px',
				height: '56px',
				boxShadow: theme.container.boxShadow,
				userSelect: 'none'
			});
			self.gui.setAttribute('role', 'group');
			self.gui.setAttribute('aria-label', 'MIDIプレーヤー');
			self.gui.tabIndex = 0;
			self.gui.style.outlineOffset = '2px';
			var addBtn = function(btn, title, leftPos, callback) {
				setStyle(btn.div, {
					position: 'absolute',
					left: leftPos + 'px',
					cursor: 'pointer'
				});
				btn.div.title = title;
				btn.div.setAttribute('role', 'button');
				btn.div.setAttribute('tabindex', '0');
				btn.div.setAttribute('aria-label', title);
				btn.div.addEventListener('click', callback);
				btn.div.addEventListener('keydown', function(e) {
					if (e.keyCode == 13 || e.keyCode == 32) {
						e.preventDefault();
						e.stopPropagation();
						callback(e)
					}
				});
				self.gui.appendChild(btn.div)
			};
			var left = 8;
			var step = 26;
			if (arg.play) {
				self.playBtn = new Btn(theme.svg.play);
				addBtn(self.playBtn, '再生', left, function() {
					self.play()
				});
				left += step
			} else {
				self.playBtn = _noBtn
			}
			if (arg.pause) {
				self.pauseBtn = new Btn(theme.svg.pause);
				addBtn(self.pauseBtn, '一時停止', left, function() {
					self.pause()
				});
				left += step
			} else {
				self.pauseBtn = _noBtn
			}
			if (arg.stop) {
				self.stopBtn = new Btn(theme.svg.stop);
				addBtn(self.stopBtn, '停止', left, function() {
					self.stop()
				});
				left += step
			} else {
				self.stopBtn = _noBtn
			}
			if (arg.loop) {
				self.loopBtn = new Btn(theme.svg.loop);
				addBtn(self.loopBtn, 'ループ', left, function() {
					self.loop()
				});
				left += step
			} else {
				self.loopBtn = _noBtn
			}
			var rx = W - 8;
			var place = function(w) {
				rx -= w;
				var l = rx;
				rx -= 2;
				return l
			};
			var makeMenu = function(opts) {
				var s = document.createElement('select');
				setStyle(s, {
					position: 'absolute',
					top: '34px',
					left: opts.left + 'px',
					width: opts.width + 'px',
					display: 'none',
					zIndex: '5',
					appearance: 'none',
					fontSize: theme.lbl.fontSize
				});
				s.setAttribute('aria-label', opts.label);
				self.gui.appendChild(s);
				return s
			};
			if (arg.midi) {
				self.midiBtn = new Btn(theme.svg.more);
				addBtn(self.midiBtn, '再生デバイス', place(24), function() {
					self.settings()
				});
				self.midiBtn.div.addEventListener('mousedown', function() {
					self._midiWasOpen = self._more ? new Date().getTime() : 0
				});
				self.sel = makeMenu({
					left: 40,
					width: W - 48,
					label: '再生デバイス'
				});
				_bindSel(self, self.sel, '_selected', '_keydown', '_closeselect')
			} else {
				self.midiBtn = _noBtn
			}
			if (arg.speed) {
				self.speedBtn = new Btn(
					'<span style="display:block;margin:-2px;width:22px;height:22px;overflow:hidden;white-space:nowrap;text-align:center;line-height:22px;font-family:sans-serif;font-size:' +
					_speedFont('×1') + 'px;color:' + theme.lbl.color + '">×1</span>');
				var sl = place(24);
				addBtn(self.speedBtn, '再生速度', sl, function() {
					self.speedMenu()
				});
				self.speedBtn.div.addEventListener('mousedown', function() {
					self._speedWasOpen = self._moreSpeed ? new Date().getTime() : 0
				});
				self.speedSel = makeMenu({
					left: Math.min(sl, W - 88),
					width: 80,
					label: '再生速度'
				});
				_bindSel(self, self.speedSel, '_speedSelected', '_speedKeydown',
					'_closeSpeed')
			} else {
				self.speedBtn = _noBtn
			}
			if (arg.volume) {
				self.volBtn = new Btn(theme.svg.volume);
				var vbl = place(24);
				addBtn(self.volBtn, '音量', vbl, function() {
					self._toggleVol()
				});
				self.volBtn.div.setAttribute('aria-haspopup', 'true');
				self.volBtn.div.setAttribute('aria-expanded', 'false');
				self.volBtn.div.addEventListener('mousedown', function() {
					self._volWasOpen = self._volOpen ? new Date().getTime() : 0
				});
				var PW = 32,
					PL = 72,
					PH = PL + 24;
				var railW = 2 + 2 * (parseInt(theme.rail.borderWidth, 10) || 1);
				self.volLen = PL;
				self.volPH = PH;
				self.volPop = document.createElement('div');
				setStyle(self.volPop, {
					position: 'absolute',
					boxSizing: 'border-box',
					left: (vbl - 4) + 'px',
					top: '34px',
					width: PW + 'px',
					height: PH + 'px',
					borderRadius: theme.container.borderRadius,
					backgroundColor: theme.container.backgroundColor,
					boxShadow: theme.container.boxShadow,
					display: 'none',
					zIndex: '5',
					touchAction: 'none'
				});
				self.volRail = document.createElement('div');
				setStyle(self.volRail, {
					display: 'block',
					position: 'absolute',
					boxSizing: 'content-box',
					top: '12px',
					left: Math.round((PW - railW) / 2) + 'px',
					width: '0',
					height: PL + 'px',
					padding: '1px',
					borderStyle: 'solid',
					borderWidth: theme.rail.borderWidth,
					borderRadius: theme.rail.borderRadius,
					borderColor: theme.rail.borderColor.enable,
					backgroundColor: theme.rail.backgroundColor.enable
				});
				self.volPop.appendChild(self.volRail);
				self.volCaret = document.createElement('div');
				setStyle(self.volCaret, {
					display: 'inline-block',
					position: 'absolute',
					boxSizing: 'content-box',
					width: '2px',
					height: '2px',
					top: '-5px',
					left: '-5px',
					padding: '4px',
					borderStyle: 'solid',
					borderWidth: theme.caret.borderWidth,
					borderRadius: theme.caret.borderRadius,
					borderColor: theme.caret.borderColor.enable,
					backgroundColor: theme.caret.backgroundColor.enable,
					cursor: 'pointer',
					zIndex: '2',
					touchAction: 'none'
				});
				self.volRail.appendChild(self.volCaret);
				self.volHit = document.createElement('div');
				setStyle(self.volHit, {
					position: 'absolute',
					boxSizing: 'border-box',
					left: '0',
					top: '0',
					width: PW + 'px',
					height: PH + 'px',
					cursor: 'pointer',
					zIndex: '1',
					touchAction: 'none',
					outlineOffset: '-2px'
				});
				self.volHit.setAttribute('role', 'slider');
				self.volHit.setAttribute('tabindex', '0');
				self.volHit.setAttribute('aria-label', '音量');
				self.volHit.setAttribute('aria-orientation', 'vertical');
				self.volHit.setAttribute('aria-valuemin', '0');
				self.volHit.setAttribute('aria-valuemax', '100');
				self.volHit.setAttribute('aria-valuenow', '100');
				self.volHit.addEventListener('mousedown', function(e) {
					self._volStart(e)
				});
				self.volHit.addEventListener('touchstart', function(e) {
					self._touchVol(e)
				});
				self.volHit.addEventListener('focusout', function() {
					self._closeVol()
				});
				self.volCaret.addEventListener('mousedown', function(e) {
					self._volStart(e)
				});
				self.volCaret.addEventListener('touchstart', function(e) {
					self._touchVol(e)
				});
				self.volPop.appendChild(self.volHit);
				self.gui.appendChild(self.volPop)
			} else {
				self.volBtn = _noBtn;
				self.volHit = null;
				self.volPop = null
			}
			if (arg.close) {
				self.closeBtn = document.createElement('div');
				setStyle(self.closeBtn, {
					display: 'inline-block',
					position: 'absolute',
					boxSizing: 'content-box',
					top: '1px',
					left: (W - 8) + 'px',
					margin: '0',
					padding: '0',
					borderRadius: theme.btn.close.borderRadius,
					backgroundColor: theme.btn.close.backgroundColor,
					width: '7px',
					height: '7px',
					lineHeight: '0',
					fontSize: '0'
				});
				self.closeBtn.innerHTML = theme.svg.close;
				self.closeBtn.title = '閉じる';
				self.closeBtn.addEventListener('click', function() {
					self.destroy()
				});
				self.gui.appendChild(self.closeBtn)
			}
			var tl = arg.time ? 42 : 0;
			var railLeft = 8 + tl + 2;
			self.rlen = W - 2 * railLeft;
			var makeLabel = function(leftPos, align) {
				var d = document.createElement('div');
				setStyle(d, {
					position: 'absolute',
					top: '33px',
					left: leftPos + 'px',
					width: '40px',
					height: '14px',
					lineHeight: '14px',
					textAlign: align,
					whiteSpace: 'nowrap',
					overflow: 'hidden',
					color: theme.lbl.color,
					fontSize: theme.lbl.fontSize,
					fontFamily: 'sans-serif',
					cursor: 'default'
				});
				d.style.fontVariantNumeric = 'tabular-nums';
				d.appendChild(document.createTextNode('0:00'));
				self.gui.appendChild(d);
				return d
			};
			if (arg.time) {
				self.timeCur = makeLabel(8, 'left');
				self.timeTot = makeLabel(W - 8 - 40, 'right')
			} else {
				self.timeCur = self.timeTot = null
			}
			self.rail = document.createElement('div');
			setStyle(self.rail, {
				display: 'inline-block',
				position: 'absolute',
				boxSizing: 'content-box',
				top: '39px',
				left: railLeft + 'px',
				width: self.rlen + 'px',
				height: '0',
				padding: '1px',
				borderStyle: 'solid',
				borderWidth: theme.rail.borderWidth,
				borderRadius: theme.rail.borderRadius,
				borderColor: theme.rail.borderColor.disable,
				backgroundColor: theme.rail.backgroundColor.disable
			});
			self.gui.appendChild(self.rail);
			self.seekHit = document.createElement('div');
			setStyle(self.seekHit, {
				position: 'absolute',
				boxSizing: 'border-box',
				left: (railLeft - 6) + 'px',
				top: '30px',
				width: (self.rlen + 12) + 'px',
				height: '20px',
				cursor: 'pointer',
				zIndex: '1',
				touchAction: 'none'
			});
			self.seekHit.setAttribute('role', 'slider');
			self.seekHit.setAttribute('tabindex', '0');
			self.seekHit.setAttribute('aria-label', 'シーク');
			self.seekHit.setAttribute('aria-valuemin', '0');
			self.seekHit.setAttribute('aria-valuemax', '0');
			self.seekHit.setAttribute('aria-valuenow', '0');
			self.seekHit.setAttribute('aria-valuetext', '0:00');
			self.seekHit.addEventListener('mousedown', function(e) {
				self._seekStart(e)
			});
			self.seekHit.addEventListener('touchstart', function(e) {
				self._touch(e, !0)
			});
			self.gui.appendChild(self.seekHit);
			self.caret = document.createElement('div');
			setStyle(self.caret, {
				display: 'inline-block',
				position: 'absolute',
				boxSizing: 'content-box',
				width: '2px',
				height: '2px',
				top: '-5px',
				left: '-5px',
				padding: '4px',
				borderStyle: 'solid',
				borderWidth: theme.caret.borderWidth,
				borderRadius: theme.caret.borderRadius,
				borderColor: theme.caret.borderColor.disable,
				backgroundColor: theme.caret.backgroundColor.disable,
				cursor: 'pointer',
				zIndex: '2',
				touchAction: 'none'
			});
			self.caret.addEventListener('mousedown', function(e) {
				self._mousedown(e)
			});
			self.caret.addEventListener('touchstart', function(e) {
				self._touch(e, !1)
			});
			self.rail.appendChild(self.caret);
			self.msg = document.createElement('div');
			setStyle(self.msg, {
				position: 'absolute',
				left: '8px',
				top: '33px',
				width: (W - 16) + 'px',
				height: '16px',
				lineHeight: '16px',
				fontSize: theme.lbl.fontSize,
				fontFamily: 'sans-serif',
				whiteSpace: 'nowrap',
				overflow: 'hidden',
				textOverflow: 'ellipsis',
				backgroundColor: theme.container.backgroundColor,
				zIndex: '3',
				display: 'none',
				cursor: 'default'
			});
			self.msg.setAttribute('role', 'status');
			self.msg.addEventListener('click', function() {
				if (self._msgError) self.message('');
			});
			self.gui.appendChild(self.msg);
			self._winHandlers = {
				mousemove: function(e) {
					self._mousemove(e)
				},
				mouseup: function(e) {
					self._mouseup(e)
				},
				touchmove: function(e) {
					if ((typeof self._caretX != 'undefined' || self._volDrag) && e.touches &&
						e.touches.length)
						self._mousemove({
							clientX: e.touches[0].clientX,
							clientY: e.touches[0].clientY,
							preventDefault: nop
						})
				},
				touchend: function() {
					self._mouseup()
				},
				touchcancel: function() {
					self._mouseup()
				}
			};
			for (var wk in self._winHandlers) window.addEventListener(wk, self._winHandlers[
				wk]);
			self.gui.addEventListener('keydown', function(e) {
				if (arg.keyboard) self._gkey(e);
			});
			var _hasWebAudio = (function() {
				var AudioContextClass = window.AudioContext || window.webkitAudioContext;
				if (!AudioContextClass) return !1;
				var proto = AudioContextClass.prototype;
				return !!((proto.createGain || proto.createGainNode) && proto.createDynamicsCompressor &&
					proto.createBuffer && proto.createOscillator && proto.createPeriodicWave &&
					proto.createBufferSource)
			})();
			var _hasWebMIDI = (function() {
				if (typeof navigator === 'undefined' || !navigator.requestMIDIAccess)
					return !1;
				try {
					return navigator.requestMIDIAccess.toString().indexOf('JZZ(') === -1
				} catch (e) {
					return !0
				}
			})();
			var _overlayMsg = null;
			if (!_hasWebAudio && !_hasWebMIDI) _overlayMsg =
				'Web Audio・Web MIDI API が使用できません';
			else if (!_hasWebAudio) _overlayMsg = 'Web Audio API が使用できません';
			if (_overlayMsg !== null) {
				var overlay = document.createElement('div');
				setStyle(overlay, {
					position: 'absolute',
					top: '0',
					left: '0',
					width: '100%',
					height: '100%',
					boxSizing: 'border-box',
					borderRadius: theme.container.borderRadius,
					backgroundColor: theme.container.backgroundColor,
					display: 'table',
					cursor: 'default',
					zIndex: '6'
				});
				overlay.title = _overlayMsg;
				var overlayInner = document.createElement('div');
				setStyle(overlayInner, {
					display: 'table-cell',
					verticalAlign: 'middle',
					textAlign: 'center',
					color: theme.lbl.color,
					fontSize: theme.lbl.fontSize,
					whiteSpace: 'nowrap',
					overflow: 'hidden',
					textOverflow: 'ellipsis'
				});
				overlayInner.appendChild(document.createTextNode(_overlayMsg));
				overlay.appendChild(overlayInner);
				self.gui.appendChild(overlay)
			}
			if (!_hasWebMIDI) {
				self._noWebMIDI = !0;
				self.midiBtn.disable();
				self.midiBtn.div.title = 'Web MIDI API が使用できません'
			}
		}
		var _floating = 0;

		function Player(x, y) {
			if (!(this instanceof Player)) return new Player(x, y);
			this._m2m1 = new JZZ.M2M1();
			this._connect(this._m2m1);
			this._volume = 1;
			this._muted = !1;
			this._speed = 1;
			this._chanVol = [];
			for (var c = 0; c < 16; c++) this._chanVol[c] = 100;
			var arg = {
				at: undefined,
				x: undefined,
				y: undefined,
				play: !0,
				record: !1,
				pause: !0,
				stop: !0,
				loop: !0,
				link: !1,
				midi: !0,
				close: !1,
				sndoff: !0,
				ports: [undefined, /MIDI Through/i],
				connect: !0,
				volume: !0,
				speed: !0,
				time: !0,
				keyboard: !0,
				width: 270
			};
			if (typeof x == 'object')
				for (var k in arg)
					if (arg.hasOwnProperty(k) && typeof x[k] != 'undefined') arg[k] = x[k];
			if (typeof arg.at == 'undefined') arg.at = x;
			if (typeof arg.x == 'undefined') arg.x = x;
			if (typeof arg.y == 'undefined') arg.y = y;
			_createGUI(this, arg);
			if (!(arg.ports instanceof Array)) arg.ports = [arg.ports];
			arg.ports.push(undefined);
			this._ports = arg.ports;
			this._conn = arg.connect;
			this._sndoff = arg.sndoff;
			this.disable();
			if (typeof arg.at == 'string') {
				try {
					document.getElementById(arg.at).appendChild(this.gui);
					return this
				} catch (e) {}
			}
			try {
				arg.at.appendChild(this.gui);
				return this
			} catch (e) {}
			if (arg.x != parseInt(arg.x) || arg.y != parseInt(arg.y)) {
				arg.x = _floating * 15 + 5;
				arg.y = _floating * 45 + 5;
				_floating++
			}
			this.gui.style.position = 'fixed';
			this.gui.style.top = arg.y + 'px';
			this.gui.style.left = arg.x + 'px';
			this.gui.style.opacity = 0.9;
			var self = this;
			this.gui.addEventListener('mousedown', function(e) {
				self._startmove(e)
			});
			document.body.appendChild(this.gui)
		}
		Player.prototype = new JZZ.Widget();
		Player.prototype.constructor = Player;
		Player.prototype.disable = function() {
			this.playBtn.disable();
			this.pauseBtn.disable();
			this.stopBtn.disable();
			this.loopBtn.disable();
			this.midiBtn.disable();
			if (this._conn && !this._noWebMIDI) this.midiBtn.off();
			this._syncVolumeUI();
			this._updateSpeedBtn();
			this.rail.style.borderColor = theme.rail.borderColor.disable;
			this.rail.style.backgroundColor = theme.rail.backgroundColor.disable;
			this.caret.style.borderColor = theme.caret.borderColor.disable;
			this.caret.style.backgroundColor = theme.caret.backgroundColor.disable
		};
		Player.prototype.enable = function() {
			this.playBtn.off();
			this.pauseBtn.off();
			this.stopBtn.off();
			this.loopBtn.off();
			if (this._loop) this.loopBtn.on();
			if (this._conn && !this._noWebMIDI) this.midiBtn.off();
			this.rail.style.borderColor = theme.rail.borderColor.enable;
			this.caret.style.backgroundColor = theme.caret.backgroundColor.enable;
			this.caret.style.borderColor = theme.caret.borderColor.enable
		};
		Player.prototype.load = function(smf) {
			var self = this;
			this._player = smf.player();
			this._player.trim();
			this._player.connect(this);
			this._player.onEnd = function() {
				self._onEnd()
			};
			this._player.filter(this._setfilter);
			if (!this._sndoff) this._player.sndOff = nop;
			if (this._speed != 1) this._player.speed(this._speed);
			if (this._loop) this._player.loop(this._loop);
			this.message('');
			this._loaded = !0;
			this.gui.title = 'on_midiplay';
			this.enable();
			this._move();
			this.onLoad(smf)
		};
		Player.prototype.filter = function(f) {
			this._setfilter = f instanceof Function ? f : undefined;
			if (this._player) this._player.filter(this._setfilter);
		};
		Player.prototype.onSelect = nop;
		Player.prototype.onEnd = nop;
		Player.prototype.onLoad = nop;
		Player.prototype._onEnd = function() {
			this.onEnd();
			if (this._loop && this._loop != -1) this._loop--;
			if (!this._loop) {
				if (this._moving) clearInterval(this._moving);
				this._move();
				this._playing = !1;
				this.playBtn.off()
			} else {
				if (this._loop == 1) {
					this._loop = 0;
					this.loopBtn.off()
				}
			}
		};
		Player.prototype._move = function() {
			var pos = this._player.positionMS(),
				dur = this._player.durationMS();
			var off = (dur > 0 ? Math.round(pos * this.rlen / dur) : 0) - 5;
			this.caret.style.left = off + 'px';
			this._updateTime(pos, dur)
		};
		Player.prototype._updateTime = function(pos, dur) {
			if (!this.timeCur) return;
			var cur = _fmtTime(pos),
				tot = _fmtTime(dur);
			if (this._lastCur === cur && this._lastTot === tot) return;
			this._lastCur = cur;
			this._lastTot = tot;
			this.timeCur.firstChild.nodeValue = cur;
			this.timeTot.firstChild.nodeValue = tot;
			this.seekHit.setAttribute('aria-valuemax', Math.round(dur / 1000));
			this.seekHit.setAttribute('aria-valuenow', Math.round(pos / 1000));
			this.seekHit.setAttribute('aria-valuetext', cur + ' / ' + tot)
		};
		Player.prototype._resumePlayer = function() {
			var pl = this._player;
			if (pl.playing) {
				if (pl.event == 'pause') pl.event = undefined
			} else pl.resume()
		};
		Player.prototype.onPlay = nop;
		Player.prototype.onResume = nop;
		Player.prototype._resume = function() {
			var self = this;
			if (this._factor() != 1) this._sendVolume();
			this._resumePlayer();
			this._moving = setInterval(function() {
				self._move()
			}, 100)
		};
		Player.prototype.play = function() {
			if (this._player) {
				var self = this;
				this.playBtn.on();
				this.pauseBtn.off();
				if (this._playing) return;
				if (this._paused) this.onResume();
				else this.onPlay();
				this._playing = !0;
				this._paused = !1;
				if (this._out || !this._conn) {
					this._resume()
				} else if (!this._waiting) {
					this._waiting = !0;
					var _prevTitle = self.gui.title;
					self.gui.title = 'MIDI出力の許可待ち…';
					_jzz().openMidiOut(self._ports).and(function() {
						self.gui.title = _prevTitle;
						self._out = this;
						self._outname = this.name();
						if (!self._noWebMIDI) self.midiBtn.title(self._outname);
						self._m2m1.connect(this);
						self._waiting = !1;
						self.onSelect(self._outname);
						if (self._playing) {
							self._resume()
						}
					}).or(function() {
						self.gui.title = _prevTitle;
						self._waiting = !1;
						self._resume()
					})
				}
			}
		};
		Player.prototype.onStop = nop;
		Player.prototype.stop = function() {
			if (this._player) {
				var self = this;
				this._player.stop();
				JZZ.lib.schedule(function() {
					self.onStop()
				});
				if (this._moving) clearInterval(this._moving);
				this._playing = !1;
				this._paused = !1;
				this.playBtn.off();
				this.pauseBtn.off();
				this._move()
			}
		};
		Player.prototype.onPause = nop;
		Player.prototype.pause = function(p) {
			if (this._player) {
				var self = this;
				if (this._paused) {
					if (typeof p == 'undefined' || p) {
						if (this._out) {
							this._resume();
							this.onResume();
							this._playing = !0;
							this._paused = !1;
							this.playBtn.on();
							this.pauseBtn.off()
						} else this.play()
					}
				} else if (this._playing) {
					if (typeof p == 'undefined' || !p) {
						this._player.pause();
						JZZ.lib.schedule(function() {
							self.onPause()
						});
						if (this._moving) clearInterval(this._moving);
						this._playing = !1;
						this._paused = !0;
						this.playBtn.off();
						this.pauseBtn.on()
					}
				}
			}
		};
		Player.prototype.onLoop = nop;
		Player.prototype.loop = function(n) {
			if (this._player) {
				var self = this;
				if (typeof n == 'undefined') n = !this._loop;
				if (n == parseInt(n) && n > 0) this._loop = n;
				else this._loop = n ? -1 : 0;
				if (this._loop == 1) this._loop = 0;
				this._player.loop(this._loop);
				JZZ.lib.schedule(function() {
					self.onLoop(n)
				});
				if (this._loop) {
					this.loopBtn.on()
				} else {
					this.loopBtn.off()
				}
			}
		};
		Player.prototype.onClose = nop;
		Player.prototype.destroy = function() {
			this.stop();
			if (this._winHandlers) {
				for (var wk in this._winHandlers) window.removeEventListener(wk, this._winHandlers[
					wk]);
				this._winHandlers = null
			}
			if (this._out) {
				var out = this._out;
				JZZ.lib.schedule(function() {
					out.close()
				})
			}
			this.gui.parentNode.removeChild(this.gui);
			this.onClose()
		};
		Player.prototype.readFile = function(f) {
			var self = this;
			var reader = new FileReader();
			reader.onload = function(e) {
				var data = '';
				var bytes = new Uint8Array(e.target.result);
				for (var i = 0; i < bytes.length; i++) data += String.fromCharCode(bytes[
					i]);
				var smf;
				var mime = 'audio/midi';
				try {
					smf = new JZZ.MIDI.Clip(data);
					mime = 'audio/midi-clip'
				} catch (err) {}
				try {
					if (!smf) {
						smf = new JZZ.MIDI.SYX(data);
						mime = 'application/octet-stream'
					}
				} catch (err) {}
				try {
					if (!smf) smf = new JZZ.MIDI.SMF(data);
					self.stop();
					JZZ.lib.schedule(function() {
						self.load(smf)
					})
				} catch (err) {
					self.error('MIDIファイルとして読み込めませんでした')
				}
			};
			reader.onerror = function() {
				self.error('ファイルを読み込めませんでした')
			};
			reader.readAsArrayBuffer(f)
		};
		Player.prototype.onSelect = nop;
		Player.prototype._closeselect = function() {
			this.midiBtn.off();
			if (this.sel) this.sel.style.display = 'none';
			this._more = !1
		};
		Player.prototype.settings = function() {
			var w = this._midiWasOpen && new Date().getTime() - this._midiWasOpen <
				600;
			this._midiWasOpen = 0;
			if (this._more) {
				if (w) this._closeselect();
				return
			}
			if (w || !this._conn || this._noWebMIDI) return;
			var self = this;
			this._more = !0;
			this.midiBtn.on();
			this.sel.style.display = 'inline-block';
			_jzz().refresh().and(function() {
				var outs = this.info().outputs;
				var i;
				while (self.sel.options.length > 0) self.sel.remove(0);
				for (i = 0; i < outs.length; i++) self.sel[i] = new Option(outs[i].name,
					outs[i].name, outs[i].name == self._outname, outs[i].name == self._outname
				);
				self.sel.size = outs.length < 2 ? 2 : outs.length;
				self.sel.focus()
			})
		};
		Player.prototype._selectMidi = function() {
			var self = this;
			_jzz().openMidiOut(this._newname).or(function() {
				self._newname = undefined;
				self._closeselect()
			}).and(function() {
				self._newname = undefined;
				if (self._outname != this.name()) {
					self._outname = this.name();
					self._closeselect();
					if (self._out) {
						if (self._playing)
							for (var c = 0; c < 16; c++) self._out._receive(JZZ.MIDI.allSoundOff(
								c));
						self._m2m1.disconnect(self._out);
						self._out.close()
					}
					self._out = this;
					self._m2m1.connect(this);
					if (!self._noWebMIDI) self.midiBtn.title(self._outname);
					self.onSelect(self._outname);
					setTimeout(function() {
						self.onSelect(self._outname)
					}, 0)
				}
			})
		};
		Player.prototype.select = function(name) {
			var self = this;
			this._newname = name || 0;
			if (this._newname == this._outname) {
				this._newname = undefined;
				this._closeselect()
			} else {
				setTimeout(function() {
					self._selectMidi()
				}, 0)
			}
		};
		Player.prototype._selected = function() {
			var selected = this.sel.options[this.sel.selectedIndex];
			if (selected) this.select(selected.value);
		};
		Player.prototype._keydown = function(e) {
			if (e.keyCode == 13 || e.keyCode == 32) this._selected();
			else if (e.keyCode == 27) this._closeselect();
		};
		Player.prototype.type = function() {
			return this._player ? this._player.type() : 0
		};
		Player.prototype.tracks = function() {
			return this._player ? this._player.tracks() : 0
		};
		Player.prototype.duration = function() {
			return this._player ? this._player.duration() : 0
		};
		Player.prototype.durationMS = function() {
			return this._player ? this._player.durationMS() : 0
		};
		Player.prototype.position = function() {
			return this._player ? this._player.position() : 0
		};
		Player.prototype.positionMS = function() {
			return this._player ? this._player.positionMS() : 0
		};
		Player.prototype.tick2ms = function() {
			return this._player ? this._player.tick2ms() : 0
		};
		Player.prototype.ms2tick = function() {
			return this._player ? this._player.ms2tick() : 0
		};
		Player.prototype.onJump = nop;
		Player.prototype.jump = function(pos) {
			if (this._player) {
				this._player.jump(pos);
				this._move();
				if (!this._playing) {
					if (pos) {
						this._paused = !0;
						this.playBtn.off();
						this.pauseBtn.on()
					} else {
						this._paused = !1;
						this.playBtn.off();
						this.pauseBtn.off()
					}
				}
				this.onJump(this._player.position())
			}
		};
		Player.prototype.jumpMS = function(pos) {
			if (this._player) {
				this._player.jumpMS(pos);
				this._move();
				if (!this._playing) {
					if (pos) {
						this._paused = !0;
						this.playBtn.off();
						this.pauseBtn.on()
					} else {
						this._paused = !1;
						this.playBtn.off();
						this.pauseBtn.off()
					}
				}
				this.onJump(this._player.position())
			}
		};
		Player.prototype.onSpeed = nop;
		Player.prototype.speed = function(x) {
			if (typeof x != 'undefined') {
				x = parseFloat(x);
				if (!(x > 0)) return this._speed;
				this._speed = x;
				if (this._player) this._player.speed(x);
				this._updateSpeedBtn();
				this.onSpeed(x)
			}
			return this._speed
		};
		Player.prototype._updateSpeedBtn = function() {
			if (this.speedBtn === _noBtn) return;
			this.speedBtn.off();
			var txt = _speedText(this._speed),
				span = this.speedBtn.div.firstChild;
			span.firstChild.nodeValue = txt;
			span.style.fontSize = _speedFont(txt) + 'px';
			this.speedBtn.div.setAttribute('aria-label', '再生速度 ' + _speedNum(this._speed) +
				'倍')
		};
		Player.prototype._closeSpeed = function() {
			if (!this.speedSel) return;
			this.speedBtn.off();
			this.speedSel.style.display = 'none';
			this._moreSpeed = !1
		};
		Player.prototype.speedMenu = function() {
			if (!this.speedSel) return;
			var w = this._speedWasOpen && new Date().getTime() - this._speedWasOpen <
				600;
			this._speedWasOpen = 0;
			if (this._moreSpeed) {
				if (w) this._closeSpeed();
				return
			}
			if (w) return;
			this._closeVol();
			var sel = this.speedSel,
				list = _speeds.slice(),
				i, x;
			if (_idxOf(list, this._speed) < 0) {
				list.push(this._speed);
				list.sort(function(a, b) {
					return a - b
				})
			}
			this._moreSpeed = !0;
			this.speedBtn.on();
			while (sel.options.length > 0) sel.remove(0);
			for (i = 0; i < list.length; i++) {
				x = list[i];
				sel[i] = new Option(_speedText(x), x, x == this._speed, x == this._speed)
			}
			sel.size = list.length;
			sel.style.display = 'inline-block';
			sel.focus()
		};
		Player.prototype._speedSelected = function() {
			var o = this.speedSel.options[this.speedSel.selectedIndex];
			if (o) this.speed(parseFloat(o.value));
			this._closeSpeed();
			this.gui.focus()
		};
		Player.prototype._speedKeydown = function(e) {
			if (e.keyCode == 13 || e.keyCode == 32) {
				e.preventDefault();
				this._speedSelected()
			} else if (e.keyCode == 27) {
				this._closeSpeed();
				this.gui.focus()
			}
		};
		var _idxOf = function(arr, v) {
			for (var i = 0; i < arr.length; i++)
				if (arr[i] === v) return i;
			return -1
		};
		Player.prototype.onVolume = nop;
		Player.prototype._factor = function() {
			return this._muted ? 0 : Math.sqrt(this._volume)
		};
		Player.prototype._sendVolume = function() {
			var f = this._factor(),
				ch;
			for (ch = 0; ch < 16; ch++) this._emit(JZZ.MIDI([0xb0 | ch, 7, Math.round(
				this._chanVol[ch] * f)]));
		};
		Player.prototype._receive = function(msg) {
			var st = msg[0],
				out = msg,
				f;
			if (!msg.isMidi2 && (st & 0xf0) == 0xb0 && msg[1] == 7) {
				this._chanVol[st & 15] = msg[2];
				f = this._factor();
				if (f != 1) out = JZZ.MIDI([st, 7, Math.round(msg[2] * f)]);
			}
			this._emit(this._filter(out));
			if (st == 0xf0 && this._factor() != 1) this._sendVolume();
		};
		Player.prototype._syncVolumeUI = function() {
			if (this.volHit) {
				var shown = this._muted ? 0 : this._volume;
				this.volCaret.style.top = (Math.round(this.volLen * (1 - shown)) - 5) +
					'px';
				this.volHit.setAttribute('aria-valuenow', String(Math.round(shown * 100)));
				this.volHit.setAttribute('aria-valuetext', this._muted ? 'ミュート' : Math.round(
					this._volume * 100) + '%')
			}
			if (this.volBtn === _noBtn) return;
			this.volBtn.div.innerHTML = (this._muted || this._volume == 0) ? theme.svg
				.mute : theme.svg.volume;
			if (this._volOpen) this.volBtn.on();
			else this.volBtn.off()
		};
		Player.prototype.volume = function(v) {
			if (typeof v == 'undefined') return this._volume;
			v = parseFloat(v);
			if (isNaN(v)) return this._volume;
			this._volume = v < 0 ? 0 : v > 1 ? 1 : Math.round(v * 100) / 100;
			this._syncVolumeUI();
			this._sendVolume();
			this.onVolume(this._volume, this._muted);
			return this._volume
		};
		Player.prototype.muted = function(m) {
			if (typeof m == 'undefined') return this._muted;
			this._muted = !!m;
			this._syncVolumeUI();
			this._sendVolume();
			this.onVolume(this._volume, this._muted);
			return this._muted
		};
		Player.prototype._uiVolume = function(v) {
			if (this._muted && v > 0) {
				this._muted = !1
			}
			this.volume(v)
		};
		Player.prototype._volFromY = function(clientY) {
			var y = clientY - this.volRail.getBoundingClientRect().top - 1;
			var r = this.volLen > 0 ? 1 - y / this.volLen : 0;
			this._uiVolume(r < 0 ? 0 : r > 1 ? 1 : r)
		};
		Player.prototype._volStart = function(e) {
			if (!_lftBtnDn(e)) return;
			e.preventDefault();
			this._volDrag = !0;
			this._volFromY(e.clientY);
			this.volHit.focus()
		};
		Player.prototype._touchVol = function(e) {
			if (!e.touches || !e.touches.length) return;
			this._volStart({
				clientX: e.touches[0].clientX,
				clientY: e.touches[0].clientY,
				buttons: 1,
				preventDefault: function() {
					if (e.cancelable) e.preventDefault();
				}
			})
		};
		Player.prototype._openVol = function() {
			if (!this.volPop || this._volOpen) return;
			this._closeSpeed();
			this._volOpen = !0;
			this._volWasOpen = 0;
			var above = this.gui.getBoundingClientRect().top + 6 - this.volPH >= 0;
			this.volPop.style.top = above ? (6 - this.volPH) + 'px' : '34px';
			this.volPop.style.display = 'block';
			this.volBtn.div.setAttribute('aria-expanded', 'true');
			this.volBtn.on();
			this.volHit.focus()
		};
		Player.prototype._closeVol = function() {
			if (!this.volPop || !this._volOpen) return;
			this._volOpen = !1;
			this._volDrag = !1;
			this.volPop.style.display = 'none';
			this.volBtn.div.setAttribute('aria-expanded', 'false');
			this.volBtn.off()
		};
		Player.prototype._toggleVol = function() {
			if (this._volWasOpen && new Date().getTime() - this._volWasOpen < 600) {
				this._volWasOpen = 0;
				if (!this._volOpen) return
			}
			if (this._volOpen) this._closeVol();
			else this._openVol()
		};
		Player.prototype.onError = nop;
		Player.prototype.message = function(text, isError) {
			this._msgError = !!(text && isError);
			if (!text) {
				this.msg.style.display = 'none';
				this.gui.title = this._loaded ? 'on_midiplay' : '';
				return
			}
			this.msg.firstChild && this.msg.removeChild(this.msg.firstChild);
			this.msg.appendChild(document.createTextNode(text));
			this.msg.title = text;
			this.gui.title = text;
			this.msg.style.color = isError ? '#c0392b' : theme.lbl.color;
			this.msg.style.textAlign = 'center';
			this.msg.setAttribute('role', isError ? 'alert' : 'status');
			this.msg.style.display = 'block'
		};
		Player.prototype.error = function(text) {
			this.message(text, !0);
			this.onError(text)
		};
		Player.prototype._seekBy = function(ms) {
			if (!this._player) return;
			var dur = this.durationMS(),
				p = this.positionMS() + ms;
			this.jumpMS(p < 0 ? 0 : p > dur ? dur : p)
		};
		Player.prototype._gkey = function(e) {
			var t = e.target || e.srcElement,
				tag = t && t.nodeName,
				k = e.keyCode,
				p = this._player,
				i;
			if (tag == 'INPUT' || tag == 'SELECT' || e.ctrlKey || e.metaKey || e.altKey)
				return;
			if (t && t.getAttribute && t.getAttribute('role') == 'button' && (k == 13 ||
					k == 32)) return;
			if (t === this.volHit && (k == 13 || k == 27 || k == 32)) {
				this._closeVol();
				this.volBtn.div.focus();
				e.preventDefault();
				return
			}
			if (t === this.volHit && (k == 35 || k == 36 || k == 37 || k == 38 || k ==
					39 || k == 40)) {
				if (k == 36) this._uiVolume(0);
				else if (k == 35) this._uiVolume(1);
				else this._uiVolume(Math.max(0, Math.min(1, this._volume + (k == 37 || k ==
					40 ? -0.1 : 0.1))));
				e.preventDefault();
				return
			}
			switch (k) {
				case 32:
				case 75:
					if (p) {
						if (this._playing || this._paused) this.pause();
						else this.play()
					} else return;
					break;
				case 37:
					this._seekBy(-5000);
					break;
				case 39:
					this._seekBy(5000);
					break;
				case 74:
					this._seekBy(-10000);
					break;
				case 76:
					this._seekBy(10000);
					break;
				case 36:
					if (p) this.jumpMS(0);
					break;
				case 35:
					if (p) this.jumpMS(Math.max(0, this.durationMS() - 1));
					break;
				case 38:
					this._uiVolume(Math.min(1, this._volume + 0.1));
					break;
				case 40:
					this._uiVolume(Math.max(0, this._volume - 0.1));
					break;
				case 77:
					this.muted(!this._muted);
					break;
				case 82:
					if (p) this.loop();
					break;
				case 188:
				case 190:
					if (!e.shiftKey) return;
					i = _idxOf(_speeds, this._speed);
					if (i < 0) {
						this.speed(1);
						break
					}
					i += k == 190 ? 1 : -1;
					if (i >= 0 && i < _speeds.length) this.speed(_speeds[i]);
					break;
				default:
					return
			}
			e.preventDefault()
		};
		Player.prototype._seekStart = function(e) {
			if (!_lftBtnDn(e) || !this._player) return;
			if (!this._more) e.preventDefault();
			var x = Math.round(e.clientX - this.rail.getBoundingClientRect().left - 1);
			x = x < 0 ? 0 : x > this.rlen ? this.rlen : x;
			this.caret.style.backgroundColor = theme.caret.backgroundColor.mouseDown;
			this._wasPlaying = undefined;
			this._caretX = e.clientX;
			this._caretPos = x;
			this.jumpMS(this.durationMS() * x / this.rlen);
			this.seekHit.focus()
		};
		Player.prototype._touch = function(e, fromHit) {
			if (!e.touches || !e.touches.length) return;
			var fake = {
				clientX: e.touches[0].clientX,
				buttons: 1,
				preventDefault: function() {
					if (e.cancelable) e.preventDefault();
				}
			};
			if (fromHit) this._seekStart(fake);
			else this._mousedown(fake)
		};

		function _lftBtnDn(e) {
			return typeof e.buttons == 'undefined' ? !e.button : e.buttons & 1
		}
		Player.prototype._mousedown = function(e) {
			if (_lftBtnDn(e) && this._player) {
				if (!this._more) e.preventDefault();
				this.caret.style.backgroundColor = theme.caret.backgroundColor.mouseDown;
				this._wasPlaying = this._playing;
				this._player.pause();
				this._caretX = e.clientX;
				this._caretPos = parseInt(this.caret.style.left) + 5
			}
		};
		Player.prototype._startmove = function(e) {
			if (_lftBtnDn(e)) {
				if (!this._more) e.preventDefault();
				this._startX = parseInt(this.gui.style.left);
				this._startY = parseInt(this.gui.style.top);
				this._clickX = e.clientX;
				this._clickY = e.clientY
			}
		};
		Player.prototype._mouseup = function() {
			this._volDrag = !1;
			if (this._player) {
				if (typeof this._caretX != 'undefined') {
					if (this._wasPlaying) {
						this._wasPlaying = undefined;
						this._resumePlayer()
					}
					this.caret.style.backgroundColor = theme.caret.backgroundColor.mouseUp;
					this._caretX = undefined
				}
			}
			if (typeof this._startX != 'undefined') {
				this._startX = undefined;
				this._startY = undefined;
				this._clickX = undefined;
				this._clickY = undefined
			}
		};
		Player.prototype._mousemove = function(e) {
			if (this._volDrag) {
				e.preventDefault();
				this._volFromY(e.clientY);
				return
			}
			if (this._more) {
				this._startX = undefined;
				this._startY = undefined;
				this._clickX = undefined;
				this._clickY = undefined
			}
			if (this._player && typeof this._caretX != 'undefined') {
				e.preventDefault();
				var to = this._caretPos + e.clientX - this._caretX;
				if (to < 0) to = 0;
				if (to > this.rlen) to = this.rlen;
				this.jumpMS(this.durationMS() * to * 1.0 / this.rlen)
			} else if (typeof this._startX != 'undefined') {
				e.preventDefault();
				this.gui.style.left = this._startX - this._clickX + e.clientX + 'px';
				this.gui.style.top = this._startY - this._clickY + e.clientY + 'px'
			}
		};
		Player.prototype._connect = Player.prototype.connect;
		Player.prototype._disconnect = Player.prototype.disconnect;
		Player.prototype.connect = function(port) {
			if (port == this) {
				this._conn = !0;
				this.midiBtn.off()
			} else {
				this._connect(port)
			}
		};
		Player.prototype.disconnect = function(port) {
			if (port == this) {
				this._conn = !1;
				if (this._out) this._m2m1.disconnect(this._out);
				this._outname = undefined;
				this.midiBtn.disable()
			} else {
				this._disconnect(port);
				this._connect(this._m2m1)
			}
		};
		Player.prototype.connected = function() {
			return this._outname
		};
		Player.jzzOptions = {
			sysex: !0
		};
		JZZ.gui.Player = Player;
		JZZ.gui.Player.Btn = Btn;
		JZZ.gui.Player.theme = theme
	}
})()
