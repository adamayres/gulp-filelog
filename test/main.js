'use strict';

var fs = require('fs');
var should = require('should');
var gutil = require('gulp-util');
var filelog = require('../');
var date = require('dateformat');

require('mocha');

describe('gulp-filelog', function () {
  var writtenValue;
  var originalStdoutWrite;
  var srcFile1;
  var srcFile2;

  function createTime () {
    return '[' + gutil.colors.grey(date(new Date(), 'HH:MM:ss')) + ']';
  }

  beforeEach(function () {
    writtenValue = null;

    // Wrap process.stdout.write so we can capture the output.
    originalStdoutWrite = process.stdout.write;
    process.stdout.write = function(value) {
      writtenValue = value;
      originalStdoutWrite.apply(this, arguments);
    };

    srcFile1 = new gutil.File({
      path: 'test/fixtures/1.txt',
      cwd: 'test/',
      base: 'test/fixtures',
      contents: fs.readFileSync('test/fixtures/1.txt')
    });

    srcFile2 = new gutil.File({
      path: 'test/fixtures/2.txt',
      cwd: 'test/',
      base: 'test/fixtures',
      contents: null
    });
  });

  it('should produce expected file via buffer', function (done) {
    var task = 'testTask';
    var streamCount = 0;
    var stream = filelog(task);
    var time = createTime();

    stream.on('error', function(err) {
      should.exist(err);
      done(err);
    });

    stream.on('data', function () {
      streamCount++;

      if (streamCount === 1) {
        writtenValue.should.eql(time + ' [' + gutil.colors.blue(task) + '] [' + gutil.colors.yellow('1') + '] [' + gutil.colors.cyan('test/fixtures/1.txt') + ']\n');
      } else if (streamCount === 2) {
        writtenValue.should.eql(time + ' [' + gutil.colors.blue(task) + '] [' + gutil.colors.yellow('2') + '] [' + gutil.colors.cyan('test/fixtures/2.txt') + '] [' + gutil.colors.magenta('EMPTY') + ']\n');
      }
    });

    stream.write(srcFile1);
    stream.write(srcFile2);
    stream.end();

    writtenValue.should.eql(time + ' [' + gutil.colors.blue(task) + '] Found [' + gutil.colors.yellow('2') + '] files.\n');
    done();
	});

  it('should handle when no task name is specified', function (done) {
    var streamCount = 0;
    var stream = filelog();
    var time = createTime();

    stream.on('error', function(err) {
      should.exist(err);
      done(err);
    });

    stream.on('data', function () {
      streamCount++;

      if (streamCount === 1) {
        writtenValue.should.eql(time + ' [' + gutil.colors.yellow('1') + '] [' + gutil.colors.cyan('test/fixtures/1.txt') + ']\n');
      } else if (streamCount === 2) {
        writtenValue.should.eql(time + ' [' + gutil.colors.yellow('2') + '] [' + gutil.colors.cyan('test/fixtures/2.txt') + '] [' + gutil.colors.magenta('EMPTY') + ']\n');
      }
    });

    stream.write(srcFile1);
    stream.write(srcFile2);
    stream.end();

    writtenValue.should.eql(time + ' Found [' + gutil.colors.yellow('2') + '] files.\n');
    done();
  });

  it('can hide empty entries without dropping files', function (done) {
    var stream = filelog('task', { skipEmpty: true });
    var nonempty = new gutil.File({ path: 'full.txt', contents: new Buffer('data') });
    var received = [];
    var messages = [];
    var log = gutil.log;
    gutil.log = function (message) { messages.push(message); };
    stream.on('data', function (file) { received.push(file); });
    stream.on('end', function () {
      gutil.log = log;
      received.should.eql([srcFile2, srcFile1, nonempty]);
      messages.length.should.eql(2);
      messages[0].should.containEql(nonempty.path);
      messages[1].should.containEql('Found [' + gutil.colors.yellow('1') + '] files.');
      done();
    });
    stream.write(srcFile2);
    stream.write(srcFile1);
    stream.end(nonempty);
  });

  afterEach(function () {
    process.stdout.write = originalStdoutWrite;
  });
});
